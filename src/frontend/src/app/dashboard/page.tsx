'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { PageHeader } from '../../components/PageHeader';
import { KpiCard } from '../../components/KpiCard';
import { ActivityFailureChart } from '../../components/charts/ActivityFailureChart';
import { chartTheme } from '../../components/charts/chart-theme';
import { Icons } from '../../components/icons';
import { apiClient } from '../../lib/api-client';
import { formatLag, formatTokens, formatUsd } from '../../lib/format';
import { THRESHOLDS, formatDelta, periodDelta, statusFor, type Delta } from '../../lib/metrics';
import { Agent, EcosystemKpiSummary, ErrorEvent, AuditEvent, AnalyticsOverview } from '../../types';

type Range = 7 | 14 | 30;

const conversationsOf = (a: Agent) => a.totalConversationsCount ?? a.totalConversations ?? 0;

const STATUS_LABEL = { ok: 'Healthy', watch: 'Watch', breach: 'Breach', neutral: '' } as const;

function direction(d: Delta | null): 'up' | 'down' | 'flat' {
  if (!d || Math.abs(d.pct) < 0.5) return 'flat';
  return d.pct > 0 ? 'up' : 'down';
}

export default function DashboardPage() {
  const [kpis, setKpis] = useState<EcosystemKpiSummary | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [recentErrors, setRecentErrors] = useState<ErrorEvent[]>([]);
  const [recentAudits, setRecentAudits] = useState<AuditEvent[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [range, setRange] = useState<Range>(14);

  const loadData = useCallback(async () => {
    setLoadError(null);
    try {
      const [kpiData, agentPaged, errorsPaged, auditsPaged, analyticsData] = await Promise.all([
        apiClient.getEcosystemKpis(),
        apiClient.getAgents({ pageSize: 50 }),
        apiClient.getTelemetryErrors({ pageSize: 5 }),
        apiClient.getAuditTrail({ pageSize: 6 }),
        apiClient.getAnalyticsOverview({ timeRange: '30d' }),
      ]);
      setKpis(kpiData);
      setAgents(agentPaged?.items || []);
      setRecentErrors(errorsPaged?.items?.slice(0, 4) || []);
      setRecentAudits(auditsPaged?.items?.slice(0, 5) || []);
      setAnalytics(analyticsData);
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    window.addEventListener('user-persona-changed', loadData);
    return () => window.removeEventListener('user-persona-changed', loadData);
  }, [loadData]);

  const activity = useMemo(() => analytics?.agentAnalytics?.activityOverTime ?? [], [analytics]);
  const errorsSeries = useMemo(() => analytics?.errorAnalytics?.errorsOverTime ?? [], [analytics]);

  // Period-over-period deltas are derived from the real series. No literals.
  const sessionsDelta = useMemo(() => periodDelta(activity, (p) => p.sessionsCount), [activity]);
  const usersDelta = useMemo(() => periodDelta(activity, (p) => p.activeUsersCount, 'mean'), [activity]);
  const latencyDelta = useMemo(() => periodDelta(activity, (p) => p.averageLatencyMs, 'mean'), [activity]);
  const failureDelta = useMemo(() => {
    const rate = (p: { errorCount: number; sessionsCount: number }) => (p.sessionsCount ? (p.errorCount / p.sessionsCount) * 100 : 0);
    return periodDelta(activity, rate, 'mean');
  }, [activity]);

  const chartData = useMemo(() => {
    const errorsByLabel = new Map(errorsSeries.map((e) => [e.label, e.errorCount]));
    return activity.slice(-range).map((p) => {
      const errors = errorsByLabel.get(p.label) ?? p.errorCount ?? 0;
      return {
        label: p.label,
        sessions: p.sessionsCount,
        errors,
        errorRatePct: p.sessionsCount ? (errors / p.sessionsCount) * 100 : 0,
      };
    });
  }, [activity, errorsSeries, range]);

  const topAgents = useMemo(
    () => [...agents].sort((a, b) => conversationsOf(b) - conversationsOf(a)).slice(0, 7),
    [agents]
  );

  const lifecycle = useMemo(() => {
    const counts: Record<string, number> = {};
    agents.forEach((a) => {
      const k = a.publicationStatus || 'Draft';
      counts[k] = (counts[k] || 0) + 1;
    });
    return counts;
  }, [agents]);

  // Attention items are derived from data and link to the filtered destination.
  const attention = useMemo(() => {
    if (!kpis) return [];
    const items: { key: string; count: number; label: string; href: string }[] = [];
    const restrictedShared = agents.filter((a) => a.dataClassification === 'Restricted' && (a.totalSharesCount || 0) > 0).length;
    if (restrictedShared) items.push({ key: 'restricted', count: restrictedShared, label: 'Restricted agents with active shares', href: '/access' });
    const unhealthy = agents.filter((a) => a.healthStatus === 'Degraded' || a.healthStatus === 'Critical').length;
    if (unhealthy) items.push({ key: 'health', count: unhealthy, label: 'Agents degraded or critical', href: '/diagnostics' });
    if (statusFor(kpis.errorRatePercentage, THRESHOLDS.errorRatePct) !== 'ok')
      items.push({ key: 'errors', count: kpis.errorRatePercentage, label: '% failure rate above threshold', href: '/diagnostics' });
    const lag = kpis.dataFreshnessLagSeconds;
    if (lag == null)
      items.push({ key: 'fresh', count: 0, label: 'No successful sync yet, check connectors', href: '/settings/connectors' });
    else if (lag > 900)
      items.push({ key: 'fresh', count: Math.round(lag / 60), label: 'min since last sync, check connectors', href: '/settings/connectors' });
    return items;
  }, [kpis, agents]);

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
        <div className="skeleton" style={{ height: 72 }} />
        <div className="skeleton" style={{ height: 52 }} />
        <div className="kpi-grid">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 150 }} />
          ))}
        </div>
        <div className="skeleton" style={{ height: 360 }} />
      </div>
    );
  }

  if (loadError || !kpis) {
    return (
      <div className="panel" role="alert">
        <div className="panel-body">
          <strong>Unable to load the dashboard.</strong>
          <p className="muted" style={{ margin: 'var(--space-2) 0 var(--space-3)' }}>{loadError}</p>
          <button className="btn btn-secondary btn-sm" onClick={() => { setLoading(true); loadData(); }}>Retry</button>
        </div>
      </div>
    );
  }

  const errStatus = statusFor(kpis.errorRatePercentage, THRESHOLDS.errorRatePct);
  const latStatus = statusFor(kpis.p95LatencyMs, THRESHOLDS.p95LatencyMs);
  const lifecycleOrder: [string, string][] = [
    ['Published', chartTheme.success],
    ['Draft', chartTheme.primary],
    ['Suspended', chartTheme.danger],
    ['Archived', chartTheme.axis],
  ];
  const lifecycleTotal = agents.length || 1;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <PageHeader
        eyebrow="Overview"
        title="Agent Ecosystem"
        description={`Last synced ${formatLag(kpis.dataFreshnessLagSeconds)} · ${kpis.publishedAgents} of ${kpis.totalAgents} agents published`}
      >
        <Link href="/settings/connectors" className="btn btn-secondary btn-sm">
          Sync &amp; connectors
        </Link>
      </PageHeader>

      {/* 1. What needs attention (data-derived) */}
      <section className={`attention-strip${attention.length ? '' : ' attention-strip-ok'}`} aria-label="Needs attention">
        <span className="attention-title">{attention.length ? 'Needs attention' : 'All clear'}</span>
        {attention.length === 0 && <span className="muted" style={{ fontSize: 'var(--font-size-sm)' }}>No governance or health issues detected.</span>}
        {attention.map((a) => (
          <Link key={a.key} href={a.href} className="attention-item">
            <strong>{a.count}</strong> {a.label} <Icons.ChevronRight size={12} />
          </Link>
        ))}
      </section>

      {/* 2. Hero KPIs: value, real delta, threshold status, trend */}
      <section aria-label="Key metrics">
        <div className="kpi-grid">
          <KpiCard
            label="Sessions (24h)"
            value={kpis.activeSessions24h.toLocaleString()}
            delta={formatDelta(sessionsDelta)}
            deltaDirection={direction(sessionsDelta)}
            subtext="vs prior 7 days"
            series={activity.slice(-14).map((p) => p.sessionsCount)}
            href="/analytics"
          />
          <KpiCard
            label="Failure rate"
            value={`${kpis.errorRatePercentage}%`}
            delta={formatDelta(failureDelta)}
            deltaDirection={direction(failureDelta)}
            upIsGood={false}
            status={errStatus}
            statusLabel={STATUS_LABEL[errStatus]}
            subtext={`target < ${THRESHOLDS.errorRatePct.watch}%`}
            series={activity.slice(-14).map((p) => (p.sessionsCount ? (p.errorCount / p.sessionsCount) * 100 : 0))}
            href="/diagnostics"
          />
          <KpiCard
            label="P95 latency"
            value={`${kpis.p95LatencyMs.toLocaleString()} ms`}
            delta={formatDelta(latencyDelta)}
            deltaDirection={direction(latencyDelta)}
            upIsGood={false}
            status={latStatus}
            statusLabel={STATUS_LABEL[latStatus]}
            subtext={`target < ${THRESHOLDS.p95LatencyMs.watch.toLocaleString()} ms`}
            series={activity.slice(-14).map((p) => p.averageLatencyMs)}
            href="/observability"
          />
          <KpiCard
            label="Unique users (24h)"
            value={kpis.uniqueUsers24h.toLocaleString()}
            delta={formatDelta(usersDelta)}
            deltaDirection={direction(usersDelta)}
            subtext="vs prior 7 days"
            series={activity.slice(-14).map((p) => p.activeUsersCount)}
            href="/analytics"
          />
        </div>
        <div className="kpi-grid-secondary" style={{ marginTop: 'var(--space-4)' }}>
          <KpiCard label="Agents" value={String(kpis.totalAgents)} subtext={`${kpis.publishedAgents} published`} href="/agents" />
          <KpiCard label="Active shares" value={String(kpis.activeSharesCount)} subtext="users, groups, depts" href="/access" />
          <KpiCard
            label="Est. AI spend (24h)"
            value={formatUsd(kpis.estimatedSpendUsd)}
            subtext={`${formatTokens(kpis.totalTokens24h)} tokens`}
            href="/analytics"
          />
        </div>
      </section>

      {/* 3. One chart that correlates traffic and failures */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Sessions and failure rate</h2>
            <p className="panel-subtitle">Read failure spikes against the traffic that produced them</p>
          </div>
          <div className="segmented" role="group" aria-label="Time range">
            {([7, 14, 30] as const).map((r) => (
              <button key={r} className={range === r ? 'active' : ''} aria-pressed={range === r} onClick={() => setRange(r)}>
                {r}d
              </button>
            ))}
          </div>
        </div>
        <div className="panel-body">
          <ActivityFailureChart data={chartData} />
        </div>
      </section>

      {/* 4. Fleet + lifecycle */}
      <div className="grid grid-2-1">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Busiest agents</h2>
              <p className="panel-subtitle">By total conversations</p>
            </div>
            <Link href="/agents" className="btn btn-secondary btn-sm">View all</Link>
          </div>
          <div className="panel-body-flush" style={{ padding: 'var(--space-3) 0' }}>
            {topAgents.length === 0 ? (
              <p className="muted" style={{ padding: 'var(--space-4)' }}>No agent activity recorded yet.</p>
            ) : (
              <table className="rank-table">
                <thead>
                  <tr>
                    <th>Agent</th>
                    <th>Dept</th>
                    <th className="num">Conversations</th>
                    <th className="num">Failure</th>
                  </tr>
                </thead>
                <tbody>
                  {topAgents.map((a) => {
                    const rate = a.errorRatePercentage;
                    const st = rate == null ? 'neutral' : statusFor(rate, THRESHOLDS.errorRatePct);
                    return (
                      <tr key={a.id}>
                        <td><Link href={`/agents/${a.id}`}>{a.displayName}</Link></td>
                        <td className="muted">{a.departmentCode || a.createdByUser?.department?.code || '·'}</td>
                        <td className="num">{conversationsOf(a).toLocaleString()}</td>
                        <td className="num" style={{ color: st === 'breach' ? 'var(--color-danger)' : st === 'watch' ? 'var(--color-warning)' : undefined }}>
                          {rate == null ? '·' : `${rate.toFixed(1)}%`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Agent lifecycle</h2>
          </div>
          <div className="panel-body">
            <div className="stacked-bar" role="img" aria-label={lifecycleOrder.map(([k]) => `${k} ${lifecycle[k] || 0}`).join(', ')}>
              {lifecycleOrder.map(([k, c]) =>
                lifecycle[k] ? <span key={k} style={{ width: `${(lifecycle[k] / lifecycleTotal) * 100}%`, background: c }} /> : null
              )}
            </div>
            <div className="stacked-legend">
              {lifecycleOrder.map(([k, c]) => (
                <span key={k}>
                  <i style={{ background: c }} />
                  {k} <strong>{lifecycle[k] || 0}</strong>
                </span>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* 5. Streams, kept short; full views are one click away */}
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))' }}>
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Recent errors</h2>
            <Link href="/diagnostics" style={{ fontSize: 'var(--font-size-xs)' }}>All errors →</Link>
          </div>
          <div className="panel-body">
            <div className="feed">
              {recentErrors.length === 0 ? (
                <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>No recent errors.</span>
              ) : (
                recentErrors.map((err) => (
                  <div key={err.id} className="feed-item feed-item-accent" style={{ '--tile-accent': 'var(--color-danger)' } as React.CSSProperties}>
                    <div className="feed-body">
                      <div className="flex-between">
                        <span className="feed-title">{err.errorCode}</span>
                        <span className="feed-meta" style={{ margin: 0 }}>
                          {new Date(err.timestampUtc ?? err.sourceTimestampUtc).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className="feed-desc truncate">{err.message}</div>
                      <div className="feed-meta">{err.agentName}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Governance activity</h2>
            <Link href="/audit" style={{ fontSize: 'var(--font-size-xs)' }}>Full trail →</Link>
          </div>
          <div className="panel-body">
            <div className="feed">
              {recentAudits.length === 0 ? (
                <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>No recent audit events.</span>
              ) : (
                recentAudits.map((aud) => {
                  const accent =
                    aud.severity === 'Critical' ? 'var(--color-danger)' : aud.severity === 'Warning' ? 'var(--color-warning)' : 'var(--color-border-strong)';
                  return (
                    <div key={aud.id} className="feed-item feed-item-accent" style={{ '--tile-accent': accent } as React.CSSProperties}>
                      <div className="feed-body">
                        <div className="flex-between">
                          <span className="feed-title">{aud.action}</span>
                          <span className="feed-meta" style={{ margin: 0 }}>
                            {new Date(aud.timestampUtc).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <div className="feed-desc">
                          <strong>{aud.actorDisplayName || aud.actorPrincipalName}</strong> → {aud.target || aud.resource}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
