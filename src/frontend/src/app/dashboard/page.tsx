'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { PageHeader } from '../../components/PageHeader';
import { StatTile } from '../../components/StatTile';
import { Icons } from '../../components/icons';
import {
  SparklineAreaChart,
  BarSeriesChart,
  DonutChart,
  HorizontalBarGauge,
  RadialGauge,
} from '../../components/TelemetryCharts';
import { apiClient } from '../../lib/api-client';
import { Agent, EcosystemKpiSummary, ErrorEvent, AuditEvent, AnalyticsOverview } from '../../types';

const ACCENTS = [
  'var(--accent-blue)',
  'var(--accent-violet)',
  'var(--accent-teal)',
  'var(--accent-amber)',
  'var(--accent-rose)',
  'var(--accent-indigo)',
];

export default function DashboardPage() {
  const [kpis, setKpis] = useState<EcosystemKpiSummary | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [recentErrors, setRecentErrors] = useState<ErrorEvent[]>([]);
  const [recentAudits, setRecentAudits] = useState<AuditEvent[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<'7d' | '14d' | '30d'>('14d');

  useEffect(() => {
    async function loadData() {
      try {
        const [kpiData, agentPaged, errorsPaged, auditsPaged, analyticsData] = await Promise.all([
          apiClient.getEcosystemKpis(),
          apiClient.getAgents({ pageSize: 50 }),
          apiClient.getTelemetryErrors({ pageSize: 5 }),
          apiClient.getAuditTrail({ pageSize: 6 }),
          apiClient.getAnalyticsOverview(),
        ]);
        setKpis(kpiData);
        setAgents(agentPaged?.items || []);
        setRecentErrors(errorsPaged?.items?.slice(0, 3) || []);
        setRecentAudits(auditsPaged?.items?.slice(0, 5) || []);
        setAnalytics(analyticsData);
      } finally {
        setLoading(false);
      }
    }
    loadData();

    const handlePersonaChange = () => loadData();
    window.addEventListener('user-persona-changed', handlePersonaChange);
    return () => window.removeEventListener('user-persona-changed', handlePersonaChange);
  }, []);

  // High-volume agent leaderboard (visual bars instead of a raw table).
  const topAgents = useMemo(
    () => [...agents].sort((a, b) => (b.totalConversations || 0) - (a.totalConversations || 0)).slice(0, 6),
    [agents]
  );
  const maxConversations = useMemo(
    () => Math.max(...topAgents.map((a) => a.totalConversations || 0), 1),
    [topAgents]
  );

  // Lifecycle distribution for the donut.
  const lifecycle = useMemo(() => {
    const counts = { Published: 0, Draft: 0, Suspended: 0, Archived: 0 } as Record<string, number>;
    agents.forEach((a) => {
      const key = a.publicationStatus || 'Draft';
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [agents]);

  const activitySeries = useMemo(() => {
    const src = analytics?.agentAnalytics?.activityOverTime || [];
    const slice = range === '7d' ? src.slice(-7) : src.slice(-14);
    return slice.map((p) => ({
      label: p.label,
      value: p.sessionsCount,
      secondaryValue: p.messagesCount,
      isAlert: (p.errorCount || 0) > 2,
    }));
  }, [analytics, range]);

  const errorSeries = useMemo(() => {
    const src = analytics?.errorAnalytics?.errorsOverTime || [];
    const slice = range === '7d' ? src.slice(-7) : src.slice(-14);
    return slice.map((p) => ({
      label: p.label,
      value: p.errorCount,
      isAlert: (p.errorCount || 0) > 2,
    }));
  }, [analytics, range]);

  if (loading || !kpis) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
        <div className="skeleton" style={{ height: 96 }} />
        <div className="stat-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 108 }} />
          ))}
        </div>
        <div className="grid grid-2-1">
          <div className="skeleton" style={{ height: 320 }} />
          <div className="skeleton" style={{ height: 320 }} />
        </div>
      </div>
    );
  }

  const successRate = Math.max(0, 100 - (kpis.errorRatePercentage || 0));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* Header */}
      <PageHeader
        eyebrow="Ecosystem"
        title="Executive Ecosystem Pulse"
        description="Unified governance, access control, and telemetry perimeter across Contoso Copilot Studio environments."
      >
        <div style={{ textAlign: 'right', marginRight: 'var(--space-2)' }}>
          <div className="stat-tile-label">Data Freshness Lag</div>
          <div
            style={{
              fontSize: 'var(--font-size-sm)',
              fontWeight: 700,
              color: 'var(--color-success-text)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <Icons.Info size={13} />
            <span>{kpis.dataFreshnessLagSeconds}s (Near Real-Time)</span>
          </div>
        </div>
        <Link href="/settings/connectors" className="btn btn-secondary btn-sm">
          Sync &amp; Connectors →
        </Link>
      </PageHeader>

      {/* KPI Rail */}
      <div className="stat-grid stagger">
        <StatTile
          label="Total Copilot Agents"
          value={kpis.totalAgents}
          subtext={`${kpis.publishedAgents} live in production`}
          icon={<Icons.Agent size={16} />}
          accent="var(--accent-blue)"
        />
        <StatTile
          label="Active Sessions (24h)"
          value={kpis.activeSessions24h.toLocaleString()}
          delta="+14.2%"
          isPositive
          subtext="vs last week"
          icon={<Icons.Observability size={16} />}
          accent="var(--accent-violet)"
        />
        <StatTile
          label="P95 Latency"
          value={`${kpis.p95LatencyMs}ms`}
          delta="-45ms"
          isPositive
          subtext="turn duration"
          icon={<Icons.Cpu size={16} />}
          accent="var(--accent-teal)"
        />
        <StatTile
          label="Failure Rate"
          value={`${kpis.errorRatePercentage}%`}
          delta="-0.3%"
          isPositive
          subtext="connector & dialog"
          icon={<Icons.AlertTriangle size={16} />}
          accent="var(--accent-amber)"
        />
        <StatTile
          label="Active Shares"
          value={kpis.activeSharesCount}
          subtext="users, groups & depts"
          icon={<Icons.Shield size={16} />}
          accent="var(--accent-indigo)"
        />
        <StatTile
          label="AI Spend (Est. 24h)"
          value={`$${kpis.estimatedSpendUsd.toFixed(2)}`}
          subtext={`${(kpis.totalTokens24h / 1000000).toFixed(2)}M tokens`}
          icon={<Icons.Database size={16} />}
          accent="var(--accent-rose)"
        />
      </div>

      {/* Attention Banner */}
      <div
        className="animate-in"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-3)',
          padding: 'var(--space-3) var(--space-4)',
          borderRadius: 'var(--radius-lg)',
          backgroundColor: 'color-mix(in srgb, var(--color-warning) 10%, var(--color-bg-surface))',
          border: '1px solid color-mix(in srgb, var(--color-warning) 30%, transparent)',
          color: 'var(--color-warning-text)',
          fontSize: 'var(--font-size-sm)',
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center' }}>
          <Icons.AlertTriangle size={18} />
        </span>
        <div style={{ flex: 1 }}>
          <strong>Attention Feed:</strong> 1 Restricted Data Classification agent (Executive Compensation Copilot) has
          active cross-department sharing grants.
        </div>
        <Link href="/access" style={{ fontWeight: 600, color: 'var(--color-warning-text)', textDecoration: 'underline' }}>
          Inspect Grants
        </Link>
      </div>

      {/* Main visual grid */}
      <div className="grid grid-2-1">
        {/* Left: trends + leaderboard */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
          <section className="panel animate-in">
            <div className="panel-header">
              <div>
                <h3 className="panel-title">
                  <Icons.Observability size={16} /> Activity &amp; Failure Trend
                </h3>
                <p className="panel-subtitle">Session volume and error incidents across the selected window</p>
              </div>
              <div className="segmented">
                {(['7d', '14d', '30d'] as const).map((r) => (
                  <button key={r} className={range === r ? 'active' : ''} onClick={() => setRange(r)}>
                    {r}
                  </button>
                ))}
              </div>
            </div>
            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <SparklineAreaChart data={activitySeries} color="var(--accent-blue)" title="activity" unit=" sessions" />
              <div className="divider" style={{ margin: 0 }} />
              <div>
                <div className="flex-between" style={{ marginBottom: 'var(--space-2)' }}>
                  <span className="stat-tile-label" style={{ letterSpacing: '0.04em' }}>
                    Error Incidents / Day
                  </span>
                  <span className="badge badge-danger">{kpis.errorRatePercentage}% failure rate</span>
                </div>
                <BarSeriesChart data={errorSeries} color="var(--accent-rose)" unit=" errors" title="errors" height={120} />
              </div>
            </div>
          </section>

          <section className="panel animate-in">
            <div className="panel-header">
              <div>
                <h3 className="panel-title">
                  <Icons.Agent size={16} /> High-Volume Agent Fleet
                </h3>
                <p className="panel-subtitle">Most utilized agents by total conversation volume</p>
              </div>
              <Link href="/agents" className="btn btn-secondary btn-sm">
                View All →
              </Link>
            </div>
            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {topAgents.length === 0 ? (
                <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                  No agent utilization recorded yet.
                </span>
              ) : (
                topAgents.map((agent, i) => (
                  <HorizontalBarGauge
                    key={agent.id}
                    label={agent.displayName}
                    sublabel={`${agent.createdByUser?.department?.code || 'IT'} • v${agent.externalVersion || '1.0'}`}
                    value={agent.totalConversations || 0}
                    maxValue={maxConversations}
                    displayValue={`${(agent.totalConversations || 0).toLocaleString()} conv`}
                    color={ACCENTS[i % ACCENTS.length]}
                  />
                ))
              )}
            </div>
          </section>
        </div>

        {/* Right: health, lifecycle, feeds */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
          <section className="panel animate-in">
            <div className="panel-header">
              <h3 className="panel-title">
                <Icons.Shield size={16} /> Fleet Health
              </h3>
            </div>
            <div className="panel-body" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-5)' }}>
              <RadialGauge
                value={successRate}
                displayValue={`${successRate.toFixed(1)}%`}
                label="Success rate"
                color="var(--accent-emerald)"
                size={128}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', flex: 1 }}>
                <div>
                  <div className="stat-tile-label">P95 Latency</div>
                  <div style={{ fontSize: 'var(--font-size-lg)', fontWeight: 700 }}>{kpis.p95LatencyMs}ms</div>
                </div>
                <div>
                  <div className="stat-tile-label">Unique Users (24h)</div>
                  <div style={{ fontSize: 'var(--font-size-lg)', fontWeight: 700 }}>
                    {kpis.uniqueUsers24h.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="panel animate-in">
            <div className="panel-header">
              <h3 className="panel-title">
                <Icons.Database size={16} /> Lifecycle Distribution
              </h3>
            </div>
            <div className="panel-body">
              <DonutChart
                segments={[
                  { label: 'Published', value: lifecycle.Published, color: 'var(--accent-emerald)' },
                  { label: 'Draft', value: lifecycle.Draft, color: 'var(--accent-blue)' },
                  { label: 'Suspended', value: lifecycle.Suspended, color: 'var(--accent-rose)' },
                  ...(lifecycle.Archived > 0
                    ? [{ label: 'Archived', value: lifecycle.Archived, color: 'var(--accent-slate)' }]
                    : []),
                ]}
                centerValue={String(agents.length || kpis.totalAgents)}
                centerLabel="agents"
                size={128}
              />
            </div>
          </section>

          <section className="panel animate-in">
            <div className="panel-header">
              <h3 className="panel-title">
                <Icons.AlertCircle size={16} /> Operational Errors
              </h3>
              <Link href="/diagnostics" style={{ fontSize: 'var(--font-size-xs)' }}>
                All errors →
              </Link>
            </div>
            <div className="panel-body">
              <div className="feed">
                {recentErrors.length === 0 ? (
                  <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                    No recent diagnostic errors logged.
                  </span>
                ) : (
                  recentErrors.map((err) => (
                    <div key={err.id} className="feed-item feed-item-accent" style={{ '--tile-accent': 'var(--color-danger)' } as React.CSSProperties}>
                      <span className="feed-icon">
                        <Icons.AlertCircle size={14} />
                      </span>
                      <div className="feed-body">
                        <div className="flex-between">
                          <span className="feed-title" style={{ color: 'var(--color-danger)' }}>
                            {err.errorCode}
                          </span>
                          <span className="feed-meta" style={{ margin: 0 }}>
                            {new Date(err.sourceTimestampUtc).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <div className="feed-desc truncate">{err.message}</div>
                        <div className="feed-meta">Agent: {err.agentName}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>

          <section className="panel animate-in">
            <div className="panel-header">
              <h3 className="panel-title">
                <Icons.Audit size={16} /> Security &amp; Audit Stream
              </h3>
              <Link href="/audit" style={{ fontSize: 'var(--font-size-xs)' }}>
                Full trail →
              </Link>
            </div>
            <div className="panel-body">
              <div className="feed">
                {recentAudits.length === 0 ? (
                  <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                    No recent audit events.
                  </span>
                ) : (
                  recentAudits.map((aud) => {
                    const accent =
                      aud.severity === 'Critical'
                        ? 'var(--color-danger)'
                        : aud.severity === 'Warning'
                          ? 'var(--color-warning)'
                          : 'var(--color-primary)';
                    return (
                      <div key={aud.id} className="feed-item feed-item-accent" style={{ '--tile-accent': accent } as React.CSSProperties}>
                        <span className="feed-icon">
                          <Icons.Audit size={14} />
                        </span>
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
    </div>
  );
}
