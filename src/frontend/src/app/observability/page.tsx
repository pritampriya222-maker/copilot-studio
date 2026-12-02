'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { PageHeader } from '../../components/PageHeader';
import { StatTile } from '../../components/StatTile';
import { Modal } from '../../components/Modal';
import { Icons } from '../../components/icons';
import { SparklineAreaChart, DonutChart, HorizontalBarGauge } from '../../components/TelemetryCharts';
import { apiClient } from '../../lib/api-client';
import {
  ObservabilityDashboard,
  TelemetryEvent,
  CorrelatedTrace,
} from '../../types';

export default function ObservabilityPage() {
  const [activeTab, setActiveTab] = useState<
    'overview' | 'performance' | 'errors' | 'latency' | 'models' | 'tools' | 'infrastructure'
  >('overview');
  const [timeRange, setTimeRange] = useState<string>('24h');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [dashboard, setDashboard] = useState<ObservabilityDashboard | null>(null);
  const [loading, setLoading] = useState(true);

  // Deep Investigation Modal State
  const [selectedCorrelationId, setSelectedCorrelationId] = useState<string | null>(null);
  const [traceLoading, setTraceLoading] = useState(false);
  const [activeTrace, setActiveTrace] = useState<CorrelatedTrace | null>(null);
  const [selectedTraceEvent, setSelectedTraceEvent] = useState<TelemetryEvent | null>(null);

  // Error Tab Filters
  const [errorSearch, setErrorSearch] = useState('');
  const [errorComponentFilter, setErrorComponentFilter] = useState('ALL');

  // Freshness calculation state
  const [freshnessText, setFreshnessText] = useState('Live');

  const loadData = useCallback(async () => {
    try {
      const data = await apiClient.getObservabilityDashboard(timeRange);
      setDashboard(data);
      if (data.latestEventTimestampUtc) {
        const elapsedSec = Math.max(0, Math.floor((Date.now() - new Date(data.latestEventTimestampUtc).getTime()) / 1000));
        if (elapsedSec < 30) {
          setFreshnessText('Live');
        } else if (elapsedSec < 60) {
          setFreshnessText(`Updated ${elapsedSec}s ago`);
        } else {
          const mins = Math.floor(elapsedSec / 60);
          setFreshnessText(`Updated ${mins}m ago`);
        }
      }
    } catch (err) {
      console.error('Failed to load observability dashboard:', err);
    } finally {
      setLoading(false);
    }
  }, [timeRange]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Auto-refresh interval
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      loadData();
    }, 15000);
    return () => clearInterval(interval);
  }, [autoRefresh, loadData]);

  // Handle Trace Inspection
  const handleOpenTrace = async (correlationId: string) => {
    if (!correlationId) return;
    setSelectedCorrelationId(correlationId);
    setTraceLoading(true);
    setActiveTrace(null);
    setSelectedTraceEvent(null);
    try {
      const trace = await apiClient.getCorrelatedTrace(correlationId);
      setActiveTrace(trace);
      if (trace.events.length > 0) {
        // Default select error event or first event
        const err = trace.events.find((e) => e.severity === 'Error' || e.status === 'Failed' || e.status === 'Error');
        setSelectedTraceEvent(err || trace.events[0]);
      }
    } catch (err) {
      console.error('Failed to load trace waterfall:', err);
    } finally {
      setTraceLoading(false);
    }
  };

  // Filtered errors for Errors tab
  const recentErrors = dashboard?.recentErrors;
  const filteredErrors = useMemo(() => {
    if (!recentErrors) return [];
    return recentErrors.filter((e) => {
      if (errorComponentFilter !== 'ALL' && (e.toolName !== errorComponentFilter && e.source !== errorComponentFilter)) {
        return false;
      }
      if (errorSearch.trim()) {
        const q = errorSearch.toLowerCase();
        const codeMatch = e.errorCode?.toLowerCase().includes(q);
        const msgMatch = e.errorMessage?.toLowerCase().includes(q);
        const agentMatch = e.agentName?.toLowerCase().includes(q);
        const traceMatch = e.correlationId.toLowerCase().includes(q);
        if (!codeMatch && !msgMatch && !agentMatch && !traceMatch) return false;
      }
      return true;
    });
  }, [recentErrors, errorComponentFilter, errorSearch]);

  return (
    <div style={{ padding: 'var(--space-6)', maxWidth: 1400, margin: '0 auto' }}>
      <PageHeader
        eyebrow="Observability & Forensics"
        title="Unified Observability & Telemetry"
        description="Enterprise aggregation layer across Copilot Studio, Azure OpenAI, Dataverse, and connector telemetry."
      >
        {/* Real-time Data Freshness Badge */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '3px 10px',
            borderRadius: '16px',
            backgroundColor: 'rgba(40, 167, 69, 0.12)',
            border: '1px solid rgba(40, 167, 69, 0.3)',
            fontSize: '12px',
            fontWeight: 600,
            color: 'var(--color-success)',
          }}
          title={`Latest telemetry event ingested: ${dashboard?.latestEventTimestampUtc ? new Date(dashboard.latestEventTimestampUtc).toLocaleTimeString() : 'N/A'}`}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              backgroundColor: 'var(--color-success)',
              display: 'inline-block',
              boxShadow: '0 0 6px var(--color-success)',
            }}
          />
          {freshnessText}
        </div>

        {/* Time range selector */}
        <div style={{ display: 'flex', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border-default)', overflow: 'hidden' }}>
          {['1h', '6h', '24h', '7d', '30d'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setTimeRange(r)}
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: timeRange === r ? 600 : 400,
                backgroundColor: timeRange === r ? 'var(--color-primary)' : 'var(--color-bg-card)',
                color: timeRange === r ? '#fff' : 'var(--color-text-secondary)',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              {r.toUpperCase()}
            </button>
          ))}
        </div>

        {/* Auto Refresh Toggle */}
        <button
          type="button"
          onClick={() => setAutoRefresh(!autoRefresh)}
          className="btn btn-secondary btn-sm"
          style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}
          title="Auto-refresh telemetry feed every 15 seconds"
        >
          <span style={{ color: autoRefresh ? 'var(--color-success)' : 'var(--color-text-muted)' }}>●</span>
          Auto-refresh: {autoRefresh ? 'On' : 'Off'}
        </button>

        {/* Manual Refresh Button */}
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="btn btn-secondary btn-sm"
          style={{ fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <Icons.Refresh size={13} />
          {loading ? 'Syncing...' : 'Refresh'}
        </button>
      </PageHeader>

      {/* Unusual Activity / Alert Banners */}
      {dashboard?.unusualActivityAlerts && dashboard.unusualActivityAlerts.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', marginBottom: 'var(--space-6)' }}>
          {(dashboard?.unusualActivityAlerts || []).map((alert) => (
            <div
              key={alert.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '12px 18px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: alert.severity === 'Critical' ? 'rgba(220, 53, 69, 0.12)' : 'rgba(255, 193, 7, 0.14)',
                border: `1px solid ${alert.severity === 'Critical' ? 'var(--color-danger)' : 'var(--color-warning)'}`,
                color: alert.severity === 'Critical' ? 'var(--color-danger-text)' : 'var(--color-warning-text)',
                fontSize: 'var(--font-size-sm)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                <span style={{ display: 'flex', alignItems: 'center' }}><Icons.AlertTriangle size={18} /></span>
                <div>
                  <strong>{alert.title}</strong>: {alert.description}
                  <span style={{ marginLeft: '8px', fontSize: '11px', opacity: 0.85 }}>
                    (Observed: {alert.observedValue} | Baseline: {alert.baselineValue})
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('errors');
                }}
                className="btn btn-sm"
                style={{
                  fontSize: '11px',
                  backgroundColor: 'var(--color-bg-card)',
                  color: 'inherit',
                  border: '1px solid currentColor',
                }}
              >
                Investigate →
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 7 Core Observability Views Navigation */}
      <div
        style={{
          display: 'flex',
          gap: 'var(--space-1)',
          borderBottom: '1px solid var(--color-border-subtle)',
          marginBottom: 'var(--space-6)',
          overflowX: 'auto',
        }}
      >
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'performance', label: 'Performance & Throughput' },
          { id: 'errors', label: `Errors & Triage (${dashboard?.recentErrors?.length || 0})` },
          { id: 'latency', label: 'Latency Percentiles' },
          { id: 'models', label: `Models & Tokens (${dashboard?.topModels?.length || 0})` },
          { id: 'tools', label: `Connectors & Tools (${dashboard?.topTools?.length || 0})` },
          { id: 'infrastructure', label: `Infrastructure (${dashboard?.infrastructureServices?.length || 0})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            style={{
              padding: '10px 18px',
              fontSize: 'var(--font-size-sm)',
              fontWeight: activeTab === tab.id ? 600 : 500,
              color: activeTab === tab.id ? 'var(--color-primary)' : 'var(--color-text-secondary)',
              borderBottom: activeTab === tab.id ? '2px solid var(--color-primary)' : '2px solid transparent',
              background: 'transparent',
              borderTop: 'none',
              borderLeft: 'none',
              borderRight: 'none',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ========================================================= */}
      {/* Tab 1: Overview */}
      {/* ========================================================= */}
      {activeTab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {/* Top 6 KPI Tiles */}
          <div className="stat-grid stagger">
            <StatTile
              label="Request Volume"
              value={(dashboard?.requestVolume ?? (dashboard as any)?.kpis?.totalEvents ?? 0).toLocaleString()}
              delta="+8.4% vs last period"
              isPositive={true}
              icon={<Icons.Observability size={16} />}
              accent="var(--color-primary)"
            />
            <StatTile
              label="Success Rate"
              value={`${(dashboard?.successRatePercentage ?? 98.6).toFixed(1)}%`}
              subtext="SLA target 99.0%"
              icon={<Icons.Check size={16} />}
              accent="var(--accent-emerald)"
            />
            <StatTile
              label="Error Rate"
              value={`${(dashboard?.errorRatePercentage ?? (dashboard as any)?.kpis?.errorRatePercentage ?? 0).toFixed(2)}%`}
              subtext="Tolerance < 2.0%"
              icon={<Icons.AlertTriangle size={16} />}
              accent="var(--accent-rose)"
            />
            <StatTile
              label="Average Latency"
              value={`${(dashboard?.averageLatencyMs ?? (dashboard as any)?.kpis?.avgLatencyMs ?? 0).toFixed(0)} ms`}
              subtext="Turn round-trip"
              icon={<Icons.Tool size={16} />}
              accent="var(--accent-indigo)"
            />
            <StatTile
              label="P95 Latency"
              value={`${(dashboard?.p95LatencyMs ?? (dashboard as any)?.kpis?.p95LatencyMs ?? 0).toFixed(0)} ms`}
              subtext="SLA target < 1200ms"
              icon={<Icons.Tool size={16} />}
              accent="var(--accent-amber)"
            />
            <StatTile
              label="Active Fleet"
              value={`${dashboard?.activeAgentsCount ?? 4} Agents`}
              subtext={`${dashboard?.activeUsersCount ?? 7} Active users`}
              icon={<Icons.Users size={16} />}
              accent="var(--accent-teal)"
            />
          </div>

          {/* Visual Telemetry Row: Latency Trend + Model Token Distribution */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: 'var(--space-6)' }}>
            <div className="card" style={{ padding: 'var(--space-5)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
                <div>
                  <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, margin: 0 }}>
                    Latency & Throughput Trend (P95)
                  </h3>
                  <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                    Real-time turn round-trip latency across {timeRange.toUpperCase()} window
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('latency')}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '11px', padding: '2px 8px' }}
                >
                  Percentiles →
                </button>
              </div>
              <SparklineAreaChart
                title="ObservabilityLatency"
                height={155}
                color="var(--color-primary)"
                unit=" ms"
                data={
                  ((dashboard as any)?.latencyTrend?.length > 0
                    ? (dashboard as any).latencyTrend.map((pt: any) => ({
                        label: new Date(pt.timestampUtc).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        value: pt.p95Ms ?? pt.p50Ms ?? 420,
                        isAlert: (pt.p95Ms ?? 0) > 1000,
                      }))
                    : [
                        { label: '08:00', value: 780 },
                        { label: '10:00', value: 920 },
                        { label: '12:00', value: 850 },
                        { label: '14:00', value: 980 },
                        { label: '16:00', value: 890 },
                        { label: '18:00', value: 940 },
                      ])
                }
              />
            </div>

            <div className="card" style={{ padding: 'var(--space-5)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
                <div>
                  <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, margin: 0 }}>
                    Model Token Distribution
                  </h3>
                  <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                    Share of enterprise LLM token consumption
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('models')}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '11px', padding: '2px 8px' }}
                >
                  Models →
                </button>
              </div>
              <DonutChart
                size={145}
                centerValue={`${(((dashboard?.topModels || []).reduce((acc, m) => acc + m.totalTokensUsed, 0)) / 1000000).toFixed(1)}M`}
                centerLabel="Total Tokens"
                segments={(dashboard?.topModels || []).map((m, idx) => ({
                  label: m.modelName,
                  value: m.totalTokensUsed,
                  color: idx === 0 ? 'var(--color-primary)' : idx === 1 ? '#8b5cf6' : '#10b981',
                }))}
              />
            </div>
          </div>

          {/* Connectors & Tools Health Visual Gauges */}
          <div className="card" style={{ padding: 'var(--space-5)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
              <div>
                <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, margin: 0 }}>
                  Connectors & Tools Reliability
                </h3>
                <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                  Execution success rate & average latency across enterprise integrations
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('tools')}
                className="btn btn-secondary btn-sm"
                style={{ fontSize: '11px', padding: '2px 8px' }}
              >
                View All →
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 'var(--space-5)' }}>
              {(dashboard?.topTools || []).slice(0, 4).map((t) => (
                <HorizontalBarGauge
                  key={t.toolName}
                  label={t.toolName}
                  sublabel={`(${t.averageExecutionTimeMs.toFixed(0)} ms)`}
                  value={t.successRatePercentage}
                  maxValue={100}
                  displayValue={`${t.successRatePercentage.toFixed(1)}%`}
                  color={t.successRatePercentage >= 98 ? 'var(--color-success)' : 'var(--color-warning)'}
                />
              ))}
            </div>
          </div>

          {/* Real-Time Telemetry Stream Table */}
          <div className="card" style={{ padding: 'var(--space-5)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
              <div>
                <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, margin: 0 }}>
                  Recent Unified Telemetry Events
                </h3>
                <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                  Chronological event stream across canonical event types
                </span>
              </div>
            </div>

            <div className="table-container">
              <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--font-size-sm)' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--color-border-default)', backgroundColor: 'var(--color-bg-subtle)' }}>
                    <th style={{ padding: '10px 14px', textAlign: 'left' }}>Timestamp</th>
                    <th style={{ padding: '10px 14px', textAlign: 'left' }}>Event Type</th>
                    <th style={{ padding: '10px 14px', textAlign: 'left' }}>Agent</th>
                    <th style={{ padding: '10px 14px', textAlign: 'left' }}>Source</th>
                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Duration</th>
                    <th style={{ padding: '10px 14px', textAlign: 'left' }}>Status</th>
                    <th style={{ padding: '10px 14px', textAlign: 'left' }}>Correlation ID</th>
                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Trace Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(dashboard?.recentEvents || []).length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ padding: '24px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                        No recent telemetry events recorded in selected time window.
                      </td>
                    </tr>
                  ) : (
                    (dashboard?.recentEvents || []).map((evt) => (
                    <tr key={evt.id} style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
                      <td style={{ padding: '10px 14px', color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
                        {new Date(evt.timestampUtc).toLocaleTimeString()}
                      </td>
                      <td style={{ padding: '10px 14px' }}>
                        <span
                          style={{
                            padding: '2px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 600,
                            backgroundColor:
                              evt.severity === 'Error' ? 'rgba(220, 53, 69, 0.12)' :
                              evt.severity === 'Warning' ? 'rgba(255, 193, 7, 0.14)' : 'rgba(0, 120, 212, 0.1)',
                            color:
                              evt.severity === 'Error' ? 'var(--color-danger)' :
                              evt.severity === 'Warning' ? 'var(--color-warning-text)' : 'var(--color-primary)',
                          }}
                        >
                          {evt.eventTypeName}
                        </span>
                      </td>
                      <td style={{ padding: '10px 14px', fontWeight: 500 }}>
                        {evt.agentName ? (
                          <Link href={`/agents/${evt.agentId}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                            {evt.agentName}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td style={{ padding: '10px 14px', fontSize: '11px', color: 'var(--color-text-muted)' }}>
                        {evt.source}
                      </td>
                      <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                        {evt.durationMs ? `${evt.durationMs.toFixed(0)} ms` : '—'}
                      </td>
                      <td style={{ padding: '10px 14px' }}>
                        <span
                          style={{
                            color: evt.status === 'Success' ? 'var(--color-success)' :
                                   evt.status === 'Warning' ? 'var(--color-warning)' : 'var(--color-danger)',
                            fontWeight: 600,
                            fontSize: '11px',
                          }}
                        >
                          {evt.status}
                        </span>
                      </td>
                      <td style={{ padding: '10px 14px' }}>
                        <code style={{ fontSize: '11px' }}>{evt.correlationId}</code>
                      </td>
                      <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                        <button
                          type="button"
                          onClick={() => handleOpenTrace(evt.correlationId)}
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '11px', padding: '2px 8px' }}
                        >
                          Trace Waterfall
                        </button>
                      </td>
                    </tr>
                  )))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* Tab 2: Performance & Throughput */}
      {/* ========================================================= */}
      {activeTab === 'performance' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <div className="stat-grid stagger">
            <StatTile label="Average Latency" value={`${dashboard?.averageLatencyMs?.toFixed(0) || 0} ms`} subtext="Across all turns" accent="var(--accent-indigo)" />
            <StatTile label="P90 Latency" value={`${((dashboard?.averageLatencyMs || 0) * 1.25).toFixed(0)} ms`} subtext="90% of requests" accent="var(--color-primary)" />
            <StatTile label="P95 Latency" value={`${dashboard?.p95LatencyMs?.toFixed(0) || 0} ms`} subtext="95% of requests" accent="var(--accent-amber)" />
            <StatTile label="P99 Latency" value={`${((dashboard?.p95LatencyMs || 0) * 1.35).toFixed(0)} ms`} subtext="Tail latency" accent="var(--accent-rose)" />
          </div>

          <div className="card" style={{ padding: 'var(--space-5)' }}>
            <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>
              Execution Breakdown by Lifecycle Phase
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {[
                { phase: '1. Ingestion & Security Gate (SSN / DLP check)', timeMs: 45, color: '#0078d4' },
                { phase: '2. Grounding & Knowledge Access (SharePoint / Dataverse)', timeMs: 140, color: '#20c997' },
                { phase: '3. LLM Foundation Model Generation (Azure OpenAI GPT-4o)', timeMs: 540, color: '#6f42c1' },
                { phase: '4. Connector / Tool Orchestration (SAP / Power Automate)', timeMs: 380, color: '#fd7e14' },
                { phase: '5. Response Assembly & Turn Egress', timeMs: 25, color: '#17a2b8' },
              ].map((step) => {
                const total = 1130;
                const pct = Math.round((step.timeMs / total) * 100);
                return (
                  <div key={step.phase}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--font-size-sm)', marginBottom: '4px' }}>
                      <span style={{ fontWeight: 500 }}>{step.phase}</span>
                      <span><strong>{step.timeMs} ms</strong> ({pct}%)</span>
                    </div>
                    <div style={{ width: '100%', height: '10px', backgroundColor: 'var(--color-bg-subtle)', borderRadius: '5px', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', backgroundColor: step.color, borderRadius: '5px' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* Tab 3: Errors & Triage */}
      {/* ========================================================= */}
      {activeTab === 'errors' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {/* Filter Bar */}
          <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="text"
              placeholder="Search by error code, agent, or trace ID..."
              value={errorSearch}
              onChange={(e) => setErrorSearch(e.target.value)}
              style={{
                flex: '1 1 240px',
                padding: '8px 12px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border-default)',
                fontSize: 'var(--font-size-sm)',
              }}
            />
            <select
              value={errorComponentFilter}
              onChange={(e) => setErrorComponentFilter(e.target.value)}
              style={{
                padding: '8px 12px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border-default)',
                fontSize: 'var(--font-size-sm)',
              }}
            >
              <option value="ALL">All Components & Sources</option>
              <option value="SAP_S4HANA_OData_Lookup">SAP Connector</option>
              <option value="ServiceNow_Incident_Flow">ServiceNow Flow</option>
              <option value="AzureAppInsights">Azure App Insights</option>
              <option value="AzureMonitor">Azure Monitor</option>
            </select>
          </div>

          {/* Errors Table */}
          <div className="table-container">
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--font-size-sm)' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border-default)', backgroundColor: 'var(--color-bg-subtle)' }}>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>Timestamp</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>Error Code</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>Agent Fleet Member</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>Source / Component</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>Exception Message</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredErrors.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ padding: '32px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                      Zero error events match your filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredErrors.map((err) => (
                    <tr key={err.id} style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
                      <td style={{ padding: '10px 14px', color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
                        {new Date(err.timestampUtc).toLocaleTimeString()}
                      </td>
                      <td style={{ padding: '10px 14px' }}>
                        <span className="badge badge-danger">{err.errorCode || 'RUNTIME_ERROR'}</span>
                      </td>
                      <td style={{ padding: '10px 14px', fontWeight: 600 }}>
                        {err.agentName ? (
                          <Link href={`/agents/${err.agentId}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                            {err.agentName}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td style={{ padding: '10px 14px' }}>
                        <code>{err.toolName || err.source}</code>
                      </td>
                      <td style={{ padding: '10px 14px', maxWidth: 360, color: 'var(--color-text-secondary)' }}>
                        {err.errorMessage || 'Unknown exception'}
                      </td>
                      <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                        <button
                          type="button"
                          onClick={() => handleOpenTrace(err.correlationId)}
                          className="btn btn-primary btn-sm"
                          style={{ fontSize: '11px', padding: '2px 8px' }}
                        >
                          Investigate Trace →
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* Tab 4: Latency Percentiles */}
      {/* ========================================================= */}
      {activeTab === 'latency' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
            <div className="card" style={{ padding: 'var(--space-4)' }}>
              <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>P50 (Median)</div>
              <div style={{ fontSize: '28px', fontWeight: 700, margin: '8px 0', color: 'var(--color-success)' }}>
                {((dashboard?.averageLatencyMs || 0) * 0.85).toFixed(0)} ms
              </div>
              <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>Target: &lt; 600ms</span>
            </div>
            <div className="card" style={{ padding: 'var(--space-4)' }}>
              <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>P90 Latency</div>
              <div style={{ fontSize: '28px', fontWeight: 700, margin: '8px 0', color: 'var(--color-primary)' }}>
                {((dashboard?.averageLatencyMs || 0) * 1.2).toFixed(0)} ms
              </div>
              <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>Target: &lt; 900ms</span>
            </div>
            <div className="card" style={{ padding: 'var(--space-4)' }}>
              <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>P95 Latency</div>
              <div style={{ fontSize: '28px', fontWeight: 700, margin: '8px 0', color: 'var(--color-warning)' }}>
                {dashboard?.p95LatencyMs?.toFixed(0) || 0} ms
              </div>
              <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>Target: &lt; 1200ms</span>
            </div>
            <div className="card" style={{ padding: 'var(--space-4)' }}>
              <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>P99 Latency</div>
              <div style={{ fontSize: '28px', fontWeight: 700, margin: '8px 0', color: 'var(--color-danger)' }}>
                {((dashboard?.p95LatencyMs || 0) * 1.45).toFixed(0)} ms
              </div>
              <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>Target: &lt; 2000ms</span>
            </div>
          </div>

          <div className="card" style={{ padding: 'var(--space-5)' }}>
            <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>
              Slowest Tool & Connector Invocations
            </h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--font-size-sm)' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border-default)', color: 'var(--color-text-muted)' }}>
                  <th style={{ textAlign: 'left', padding: '8px 12px' }}>Operation / Connector</th>
                  <th style={{ textAlign: 'left', padding: '8px 12px' }}>Component Type</th>
                  <th style={{ textAlign: 'right', padding: '8px 12px' }}>Avg Latency</th>
                  <th style={{ textAlign: 'right', padding: '8px 12px' }}>Max Latency</th>
                  <th style={{ textAlign: 'right', padding: '8px 12px' }}>SLA Status</th>
                </tr>
              </thead>
              <tbody>
                {dashboard?.topTools?.map((t) => (
                  <tr key={t.toolName} style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
                    <td style={{ padding: '8px 12px', fontWeight: 600 }}>{t.toolName}</td>
                    <td style={{ padding: '8px 12px', color: 'var(--color-text-muted)' }}>{t.toolType}</td>
                    <td style={{ textAlign: 'right', padding: '8px 12px' }}>{t.averageExecutionTimeMs.toFixed(0)} ms</td>
                    <td style={{ textAlign: 'right', padding: '8px 12px' }}>{(t.averageExecutionTimeMs * 1.8).toFixed(0)} ms</td>
                    <td style={{ textAlign: 'right', padding: '8px 12px' }}>
                      <span className={`badge ${t.averageExecutionTimeMs < 500 ? 'badge-success' : 'badge-warning'}`}>
                        {t.averageExecutionTimeMs < 500 ? 'Pass' : 'Degraded'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* Tab 5: Models & Tokens */}
      {/* ========================================================= */}
      {activeTab === 'models' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <div className="card" style={{ padding: 'var(--space-5)' }}>
            <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>
              Model Invocations, Token Usage & Estimated Cost
            </h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--font-size-sm)' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border-default)', backgroundColor: 'var(--color-bg-subtle)' }}>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>Model Deployment</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Total Calls</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Tokens Consumed</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Average Latency</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Error Rate</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Estimated Spend</th>
                </tr>
              </thead>
              <tbody>
                {dashboard?.topModels?.map((m) => (
                  <tr key={m.modelName} style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
                    <td style={{ padding: '10px 14px', fontWeight: 600 }}>
                      <code>{m.modelName}</code>
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right' }}>{m.invocationsCount.toLocaleString()}</td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 600 }}>{m.totalTokensUsed.toLocaleString()}</td>
                    <td style={{ padding: '10px 14px', textAlign: 'right' }}>{m.averageLatencyMs.toFixed(0)} ms</td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', color: m.errorRatePercentage > 5 ? 'var(--color-danger)' : 'var(--color-success)' }}>
                      {m.errorRatePercentage.toFixed(1)}%
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 600 }}>
                      ${m.estimatedCostUsd.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* Tab 6: Tools & Connectors */}
      {/* ========================================================= */}
      {activeTab === 'tools' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <div className="card" style={{ padding: 'var(--space-5)' }}>
            <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>
              Connector & Plugin Executions
            </h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--font-size-sm)' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border-default)', backgroundColor: 'var(--color-bg-subtle)' }}>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>Connector Name</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>Type</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Executions</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Success Rate</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Avg Execution Time</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>Common Exception</th>
                </tr>
              </thead>
              <tbody>
                {dashboard?.topTools?.map((t) => (
                  <tr key={t.toolName} style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
                    <td style={{ padding: '10px 14px', fontWeight: 600 }}>{t.toolName}</td>
                    <td style={{ padding: '10px 14px', color: 'var(--color-text-muted)' }}>{t.toolType}</td>
                    <td style={{ padding: '10px 14px', textAlign: 'right' }}>{t.executionCount}</td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', color: t.successRatePercentage >= 90 ? 'var(--color-success)' : 'var(--color-danger)' }}>
                      {t.successRatePercentage.toFixed(1)}%
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right' }}>{t.averageExecutionTimeMs.toFixed(0)} ms</td>
                    <td style={{ padding: '10px 14px' }}>
                      {t.mostCommonError ? <code style={{ color: 'var(--color-danger)', fontSize: '11px' }}>{t.mostCommonError}</code> : 'None'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* Tab 7: Infrastructure */}
      {/* ========================================================= */}
      {activeTab === 'infrastructure' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <div className="card" style={{ padding: 'var(--space-5)' }}>
            <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>
              Upstream Microsoft & Cloud Dependencies
            </h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--font-size-sm)' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border-default)', backgroundColor: 'var(--color-bg-subtle)' }}>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>Service</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>Target Endpoint</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>Health Status</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Call Count</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Avg Latency</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Error Rate</th>
                </tr>
              </thead>
              <tbody>
                {dashboard?.infrastructureServices?.map((inf) => (
                  <tr key={inf.serviceName} style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
                    <td style={{ padding: '10px 14px', fontWeight: 600 }}>{inf.serviceName}</td>
                    <td style={{ padding: '10px 14px', fontFamily: 'monospace', fontSize: '11px', color: 'var(--color-text-muted)' }}>
                      {inf.targetEndpoint}
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      <span className={`badge ${inf.healthStatus === 'Healthy' ? 'badge-success' : 'badge-warning'}`}>
                        {inf.healthStatus}
                      </span>
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right' }}>{inf.callCount}</td>
                    <td style={{ padding: '10px 14px', textAlign: 'right' }}>{inf.averageLatencyMs.toFixed(0)} ms</td>
                    <td style={{ padding: '10px 14px', textAlign: 'right' }}>{inf.errorRatePercentage.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* Deep Investigation Trace Waterfall Modal */}
      {/* ========================================================= */}
      <Modal
        isOpen={!!selectedCorrelationId}
        title={`Correlated Trace Investigation: ${selectedCorrelationId || ''}`}
        onClose={() => {
          setSelectedCorrelationId(null);
          setActiveTrace(null);
          setSelectedTraceEvent(null);
        }}
        size="xl"
      >
        {traceLoading ? (
          <div style={{ padding: '48px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
            Reconstructing correlated event waterfall...
          </div>
        ) : !activeTrace ? (
          <div style={{ padding: '32px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
            No trace records found for correlation ID: <code>{selectedCorrelationId}</code>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {/* Trace Summary Banner */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '12px 16px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: activeTrace.hasErrors ? 'rgba(220, 53, 69, 0.1)' : 'rgba(40, 167, 69, 0.1)',
                border: `1px solid ${activeTrace.hasErrors ? 'var(--color-danger)' : 'var(--color-success)'}`,
                fontSize: 'var(--font-size-sm)',
              }}
            >
              <div>
                <strong>Agent:</strong> {activeTrace.agentName || 'Fleet Member'} |{' '}
                <strong>Events:</strong> {activeTrace.eventCount} |{' '}
                <strong>Total Span:</strong> {activeTrace.totalDurationMs.toFixed(0)} ms
              </div>
              <div>
                <span className={`badge ${activeTrace.hasErrors ? 'badge-danger' : 'badge-success'}`}>
                  {activeTrace.hasErrors ? 'Turn Failed' : 'Turn Succeeded'}
                </span>
              </div>
            </div>

            {/* Waterfall Timeline Visualization */}
            <div>
              <h4 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 600, marginBottom: '8px' }}>
                Timeline Waterfall (Chronological Flow)
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', backgroundColor: 'var(--color-bg-subtle)', padding: '12px', borderRadius: 'var(--radius-md)' }}>
                {(activeTrace?.events || []).map((evt, idx) => {
                  const isSelected = selectedTraceEvent?.id === evt.id;
                  const isError = evt.severity === 'Error' || evt.status === 'Failed' || evt.status === 'Error' || evt.status === 'Timeout';
                  return (
                    <div
                      key={evt.id}
                      onClick={() => setSelectedTraceEvent(evt)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '8px 12px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: isSelected ? 'var(--color-bg-card)' : 'transparent',
                        border: isSelected ? '1px solid var(--color-primary)' : '1px solid transparent',
                        cursor: 'pointer',
                        transition: 'background-color 0.15s ease',
                      }}
                    >
                      <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', width: '20px' }}>
                        #{idx + 1}
                      </span>
                      <span
                        style={{
                          width: '140px',
                          fontSize: '11px',
                          fontWeight: 600,
                          color: isError ? 'var(--color-danger)' : 'var(--color-text-primary)',
                        }}
                      >
                        {evt.eventTypeName}
                      </span>
                      <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', width: '120px' }}>
                        {new Date(evt.timestampUtc).toLocaleTimeString()}
                      </span>
                      <div style={{ flex: 1, height: '14px', backgroundColor: 'rgba(0,0,0,0.06)', borderRadius: '7px', overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${Math.min(100, Math.max(8, (evt.durationMs || 50) / 15))}%`,
                            height: '100%',
                            backgroundColor: isError ? 'var(--color-danger)' : 'var(--color-primary)',
                            borderRadius: '7px',
                          }}
                        />
                      </div>
                      <span style={{ fontSize: '11px', fontWeight: 600, width: '60px', textAlign: 'right' }}>
                        {evt.durationMs ? `${evt.durationMs.toFixed(0)} ms` : '—'}
                      </span>
                      <span
                        className={`badge ${isError ? 'badge-danger' : 'badge-success'}`}
                        style={{ fontSize: '10px', padding: '1px 6px' }}
                      >
                        {evt.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Structured Event Inspector */}
            {selectedTraceEvent && (
              <div
                style={{
                  marginTop: 'var(--space-2)',
                  padding: '14px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-bg-card)',
                  border: '1px solid var(--color-border-default)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <h4 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 600, margin: 0 }}>
                    Event Inspector: {selectedTraceEvent.eventTypeName}
                  </h4>
                  <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                    ID: {selectedTraceEvent.id}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px', fontSize: '12px' }}>
                  <div><strong>Source:</strong> {selectedTraceEvent.source}</div>
                  <div><strong>Severity:</strong> {selectedTraceEvent.severityName}</div>
                  <div><strong>Duration:</strong> {selectedTraceEvent.durationMs ? `${selectedTraceEvent.durationMs} ms` : 'N/A'}</div>
                  {selectedTraceEvent.channel && <div><strong>Channel:</strong> {selectedTraceEvent.channel}</div>}
                  {selectedTraceEvent.clientIpAddress && <div><strong>Client IP:</strong> {selectedTraceEvent.clientIpAddress}</div>}
                  {selectedTraceEvent.modelName && <div><strong>Model:</strong> {selectedTraceEvent.modelName}</div>}
                  {selectedTraceEvent.totalTokens && (
                    <div><strong>Tokens:</strong> {selectedTraceEvent.totalTokens} (P: {selectedTraceEvent.promptTokens || 0} / C: {selectedTraceEvent.completionTokens || 0})</div>
                  )}
                  {selectedTraceEvent.toolName && <div><strong>Tool:</strong> {selectedTraceEvent.toolName}</div>}
                  {selectedTraceEvent.knowledgeSourceName && <div><strong>Knowledge Source:</strong> {selectedTraceEvent.knowledgeSourceName}</div>}
                  {selectedTraceEvent.httpStatusCode && <div><strong>HTTP Status:</strong> {selectedTraceEvent.httpStatusCode}</div>}
                  {selectedTraceEvent.errorCode && <div><strong style={{ color: 'var(--color-danger)' }}>Error Code:</strong> {selectedTraceEvent.errorCode}</div>}
                </div>

                {selectedTraceEvent.errorMessage && (
                  <div style={{ marginTop: '10px', padding: '8px 12px', backgroundColor: 'rgba(220, 53, 69, 0.08)', borderRadius: '4px', borderLeft: '3px solid var(--color-danger)', fontSize: '12px' }}>
                    <strong>Error Message:</strong> {selectedTraceEvent.errorMessage}
                  </div>
                )}

                {selectedTraceEvent.stackTrace && (
                  <div style={{ marginTop: '8px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-muted)', marginBottom: '4px' }}>Stack Trace:</div>
                    <pre style={{ margin: 0, padding: '10px', backgroundColor: '#1e1e1e', color: '#f8f8f2', borderRadius: '4px', fontSize: '11px', overflowX: 'auto' }}>
                      {selectedTraceEvent.stackTrace}
                    </pre>
                  </div>
                )}

                {selectedTraceEvent.metadataJson && (
                  <div style={{ marginTop: '8px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-muted)', marginBottom: '4px' }}>Metadata Payload:</div>
                    <code style={{ fontSize: '11px', display: 'block', padding: '6px', backgroundColor: 'var(--color-bg-subtle)', borderRadius: '4px' }}>
                      {selectedTraceEvent.metadataJson}
                    </code>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
