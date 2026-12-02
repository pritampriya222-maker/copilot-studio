'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { PageHeader } from '../../components/PageHeader';
import { StatTile } from '../../components/StatTile';
import { Icons } from '../../components/icons';
import { BarSeriesChart, DonutChart, HorizontalBarGauge } from '../../components/TelemetryCharts';
import { apiClient } from '../../lib/api-client';
import { ErrorEvent, ErrorAnalytics } from '../../types';

const SEVERITY_COLORS: Record<string, string> = {
  Critical: 'var(--accent-rose)',
  Warning: 'var(--accent-amber)',
  Information: 'var(--accent-blue)',
};

export default function DiagnosticsPage() {
  const [errors, setErrors] = useState<ErrorEvent[]>([]);
  const [analytics, setAnalytics] = useState<ErrorAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadErrors() {
      try {
        const [errorData, analyticsData] = await Promise.all([
          apiClient.getTelemetryErrors(),
          apiClient.getErrorAnalytics(),
        ]);
        setErrors(errorData.items || []);
        setAnalytics(analyticsData);
      } finally {
        setLoading(false);
      }
    }
    loadErrors();
  }, []);

  const errorTrend = useMemo(
    () =>
      (analytics?.errorsOverTime || []).map((p) => ({
        label: p.label,
        value: p.errorCount,
        isAlert: (p.errorCount || 0) > 2,
      })),
    [analytics]
  );

  const severitySegments = useMemo(
    () =>
      (analytics?.severityBreakdown || []).map((s) => ({
        label: s.severity,
        value: s.count,
        color: SEVERITY_COLORS[s.severity] || 'var(--accent-slate)',
      })),
    [analytics]
  );

  const topErrorTypes = useMemo(() => (analytics?.errorsByType || []).slice(0, 6), [analytics]);
  const maxTypeCount = Math.max(...topErrorTypes.map((t) => t.count), 1);

  const criticalCount =
    analytics?.severityBreakdown?.find((s) => s.severity === 'Critical')?.count ?? 0;
  const unresolvedCount = errors.filter((e) => !e.isResolved).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <PageHeader
        eyebrow="Observability & Forensics"
        title="Operational Diagnostics & Error Forensics"
        description="Real-time exception streams, plugin timeouts, and rate limits ingested from Azure Application Insights & Azure Monitor."
      >
        <Link href="/observability" className="btn btn-secondary btn-sm">
          Telemetry & Traces →
        </Link>
      </PageHeader>

      {/* KPI rail */}
      <div className="stat-grid stagger">
        <StatTile
          label="Total Errors"
          value={analytics?.totalErrors ?? errors.length}
          subtext="in current window"
          icon={<Icons.AlertCircle size={16} />}
          accent="var(--accent-rose)"
        />
        <StatTile
          label="Failure Rate"
          value={`${analytics?.errorRatePercentage ?? 0}%`}
          delta="-0.3%"
          isPositive
          subtext="vs previous period"
          icon={<Icons.Observability size={16} />}
          accent="var(--accent-amber)"
        />
        <StatTile
          label="Critical Incidents"
          value={criticalCount}
          subtext="require intervention"
          icon={<Icons.AlertTriangle size={16} />}
          accent="var(--accent-rose)"
        />
        <StatTile
          label="Unresolved"
          value={unresolvedCount || errors.length}
          subtext="open diagnostic items"
          icon={<Icons.Info size={16} />}
          accent="var(--accent-violet)"
        />
      </div>

      {/* Visual analytics */}
      <div className="grid grid-2-1">
        <section className="panel animate-in">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">
                <Icons.Observability size={16} /> Error Incident Trend
              </h3>
              <p className="panel-subtitle">Daily error counts across the observation window</p>
            </div>
          </div>
          <div className="panel-body">
            <BarSeriesChart
              data={errorTrend}
              color="var(--accent-rose)"
              unit=" errors"
              title="error-trend"
              height={200}
            />
          </div>
        </section>

        <section className="panel animate-in">
          <div className="panel-header">
            <h3 className="panel-title">
              <Icons.AlertTriangle size={16} /> Severity Breakdown
            </h3>
          </div>
          <div className="panel-body">
            <DonutChart
              segments={severitySegments}
              centerValue={String(analytics?.totalErrors ?? errors.length)}
              centerLabel="errors"
              size={132}
            />
          </div>
        </section>
      </div>

      <section className="panel animate-in">
        <div className="panel-header">
          <div>
            <h3 className="panel-title">
              <Icons.Analytics size={16} /> Top Failure Signatures
            </h3>
            <p className="panel-subtitle">Ranked error codes by incident volume</p>
          </div>
        </div>
        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {topErrorTypes.length === 0 ? (
            <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
              No error aggregates available.
            </span>
          ) : (
            topErrorTypes.map((t) => (
              <HorizontalBarGauge
                key={t.errorCode}
                label={t.errorCode}
                sublabel={t.errorMessageSummary}
                value={t.count}
                maxValue={maxTypeCount}
                displayValue={`${t.count} • ${t.percentageOfTotal}%`}
                color={SEVERITY_COLORS[t.mostCommonSeverity] || 'var(--accent-rose)'}
              />
            ))
          )}
        </div>
      </section>

      {/* Incident log */}
      <section className="panel animate-in">
        <div className="panel-header">
          <div>
            <h3 className="panel-title">Incident Log</h3>
            <p className="panel-subtitle">Correlated exceptions with deep-links to impacted conversations</p>
          </div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          {loading ? (
            <div style={{ padding: 'var(--space-5)' }}>
              <div className="skeleton" style={{ height: 120 }} />
            </div>
          ) : errors.length === 0 ? (
            <div style={{ padding: 'var(--space-6)', textAlign: 'center', color: 'var(--color-text-muted)' }}>
              <Icons.Check size={28} />
              <div className="mt-2">No active diagnostic errors. All connectors operating nominally.</div>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Impacted Agent</th>
                  <th>Error Code</th>
                  <th>Failing Component</th>
                  <th>Message</th>
                  <th>Trace ID</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {errors.map((err) => (
                  <tr key={err.id}>
                    <td>
                      <span style={{ fontSize: 'var(--font-size-xs)', whiteSpace: 'nowrap' }}>
                        {new Date(err.sourceTimestampUtc).toLocaleString()}
                      </span>
                    </td>
                    <td>
                      <strong>{err.agentName}</strong>
                    </td>
                    <td>
                      <span className="badge badge-danger">{err.errorCode}</span>
                    </td>
                    <td>
                      <code>{err.component}</code>
                    </td>
                    <td style={{ maxWidth: 400 }}>
                      <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-primary)' }}>
                        {err.message}
                      </div>
                    </td>
                    <td>
                      {err.traceId ? <code>{err.traceId.slice(0, 12)}...</code> : '—'}
                    </td>
                    <td>
                      {err.conversationId ? (
                        <Link
                          href={`/conversations?sessionId=${err.conversationId}`}
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '2px 8px' }}
                        >
                          Inspect Chat →
                        </Link>
                      ) : (
                        <Link
                          href={`/agents/${err.agentId}`}
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '2px 8px' }}
                        >
                          Agent Hub →
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
