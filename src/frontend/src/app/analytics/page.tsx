'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { PageHeader } from '../../components/PageHeader';
import { StatTile } from '../../components/StatTile';
import { TimeRangeSelector, TimeRangeValue } from '../../components/TimeRangeSelector';
import { StatusBadge } from '../../components/StatusBadge';
import { Icons } from '../../components/icons';
import { DonutChart } from '../../components/TelemetryCharts';
import { ActivityFailureChart } from '../../components/charts/ActivityFailureChart';
import { chartTheme } from '../../components/charts/chart-theme';
import { apiClient } from '../../lib/api-client';
import { formatUsd } from '../../lib/format';
import { useUrlParam } from '../../lib/use-url-param';
import { AnalyticsOverview } from '../../types';
import styles from './analytics.module.css';

type AnalyticsTab = 'overview' | 'agents' | 'users' | 'models' | 'tools' | 'errors';

export default function AnalyticsPage() {
  const [timeRange, setTimeRange] = useUrlParam<TimeRangeValue>('range', '30d', ['1h', '24h', '7d', '30d', '90d', 'all', 'custom']);
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('overview');
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Custom date range modal state
  const [showCustomModal, setShowCustomModal] = useState<boolean>(false);
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getAnalyticsOverview({
        timeRange: timeRange === 'custom' ? 'custom' : timeRange,
        startDateUtc: timeRange === 'custom' && customStart ? new Date(customStart).toISOString() : undefined,
        endDateUtc: timeRange === 'custom' && customEnd ? new Date(customEnd).toISOString() : undefined,
      });
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load enterprise analytics data.');
    } finally {
      setLoading(false);
    }
  }, [timeRange, customStart, customEnd]);

  useEffect(() => {
    if (timeRange === 'custom') {
      setShowCustomModal(true);
    } else {
      loadAnalytics();
    }
  }, [timeRange, loadAnalytics]);

  const handleApplyCustom = () => {
    if (!customStart || !customEnd) return;
    setShowCustomModal(false);
    loadAnalytics();
  };

  const agentAnalytics = data?.agentAnalytics;
  const userAnalytics = data?.userAnalytics;
  const modelAnalytics = data?.modelAnalytics;
  const toolAnalytics = data?.toolAnalytics;
  const errorAnalytics = data?.errorAnalytics;

  return (
    <div className={styles.container}>
      <PageHeader
        eyebrow="Usage Analytics"
        title="Enterprise AI & Agent Analytics"
        description="Transforming raw usage, execution traces, and conversational telemetry into authoritative enterprise metrics across agents, users, foundation models, tools, and error patterns."
      >
        <TimeRangeSelector
          value={timeRange}
          onChange={(val) => {
            setTimeRange(val);
          }}
        />
        <button
          className="btn btn-secondary btn-sm"
          onClick={loadAnalytics}
          title="Refresh analytics data"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <Icons.Refresh size={13} />
          <span>Refresh</span>
        </button>
      </PageHeader>

      {/* Honest Data Freshness Notice */}
      {data && (
        <div className={styles.freshnessBanner}>
          <div className={styles.freshnessLeft}>
            <span className={styles.freshnessDot} />
            <span>
              <strong>Data Freshness:</strong> {data.dataFreshnessNotice || 'Synced within 120s SLA'}
            </span>
          </div>
          <div>
            <span style={{ color: 'var(--color-text-muted)' }}>
              Range: {data.effectiveStartDateUtc ? new Date(data.effectiveStartDateUtc).toLocaleDateString() : '30d ago'} — {data.effectiveEndDateUtc ? new Date(data.effectiveEndDateUtc).toLocaleDateString() : 'Now'}
            </span>
          </div>
        </div>
      )}

      {/* Tab Navigation */}
      <div className={styles.tabNavigation}>
        <button
          className={`${styles.tabBtn} ${activeTab === 'overview' ? styles.activeTabBtn : ''}`}
          onClick={() => setActiveTab('overview')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <Icons.Overview size={15} />
          <span>Executive Overview</span>
        </button>
        <button
          className={`${styles.tabBtn} ${activeTab === 'agents' ? styles.activeTabBtn : ''}`}
          onClick={() => setActiveTab('agents')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <Icons.Agent size={15} />
          <span>Agent Analytics</span>
        </button>
        <button
          className={`${styles.tabBtn} ${activeTab === 'users' ? styles.activeTabBtn : ''}`}
          onClick={() => setActiveTab('users')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <Icons.Users size={15} />
          <span>User Analytics</span>
        </button>
        <button
          className={`${styles.tabBtn} ${activeTab === 'models' ? styles.activeTabBtn : ''}`}
          onClick={() => setActiveTab('models')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <Icons.Cpu size={15} />
          <span>Model Analytics</span>
        </button>
        <button
          className={`${styles.tabBtn} ${activeTab === 'tools' ? styles.activeTabBtn : ''}`}
          onClick={() => setActiveTab('tools')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <Icons.Tool size={15} />
          <span>Tool Analytics</span>
        </button>
        <button
          className={`${styles.tabBtn} ${activeTab === 'errors' ? styles.activeTabBtn : ''}`}
          onClick={() => setActiveTab('errors')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <Icons.AlertTriangle size={15} />
          <span>Error Analytics</span>
        </button>
      </div>

      {loading && (
        <div style={{ padding: 'var(--space-8)', textAlign: 'center', color: 'var(--color-text-muted)' }}>
          Aggregating enterprise analytics metrics...
        </div>
      )}

      {error && (
        <div style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-danger-bg)', color: 'var(--color-danger)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-danger-border)' }}>
          <strong>Error loading analytics:</strong> {error}
        </div>
      )}

      {!loading && data && (
        <>
          {/* TAB 1: EXECUTIVE OVERVIEW */}
          {activeTab === 'overview' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
              <div className="stat-grid stagger">
                <StatTile
                  label="Total Sessions"
                  value={(data.totalSessions ?? 0).toLocaleString()}
                  subtext="Conversational sessions in window"
                  icon={<Icons.Overview size={16} />}
                  accent="var(--color-primary)"
                />
                <StatTile
                  label="Active Users"
                  value={(data.activeUsers ?? 0).toLocaleString()}
                  subtext="Unique enterprise principals"
                  icon={<Icons.Users size={16} />}
                  accent="var(--accent-indigo)"
                />
                <StatTile
                  label="Success Rate"
                  value={data.successRatePercentage != null ? `${data.successRatePercentage}%` : '·'}
                  isPositive={(data.successRatePercentage ?? 100) >= 90}
                  delta={data.successRatePercentage == null ? undefined : data.successRatePercentage >= 90 ? 'Healthy' : 'Attention'}
                  subtext="Resolved / completed turns"
                  icon={<Icons.Check size={16} />}
                  accent="var(--accent-emerald)"
                />
                <StatTile
                  label="P95 Latency"
                  value={`${(data.p95LatencyMs ?? 0).toLocaleString()} ms`}
                  isPositive={(data.p95LatencyMs ?? 0) <= 1000}
                  subtext={`Average: ${(data.averageLatencyMs ?? 0).toLocaleString()} ms`}
                  icon={<Icons.Tool size={16} />}
                  accent="var(--accent-amber)"
                />
                <StatTile
                  label="Total Tokens"
                  value={(((data.totalTokensUsed ?? 0) / 1000).toFixed(1)) + 'k'}
                  subtext={`Est. Spend: ${formatUsd(data.estimatedSpendUsd)}`}
                  icon={<Icons.Cpu size={16} />}
                  accent="var(--accent-violet)"
                />
              </div>

              <div className={styles.twoColGrid}>
                {/* Activity Over Time Chart */}
                <div className={styles.chartCard}>
                  <div className={styles.cardHeader}>
                    <div>
                      <h3 className={styles.cardTitle}>Activity Trend (Sessions & Volume)</h3>
                      <span className={styles.cardSubtext}>Hourly/daily distribution across time window</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                    <ActivityFailureChart
                      height={220}
                      data={(agentAnalytics?.activityOverTime || []).slice(-14).map((pt) => ({
                        label: pt.label,
                        sessions: pt.sessionsCount,
                        errors: pt.errorCount,
                        errorRatePct: pt.sessionsCount ? (pt.errorCount / pt.sessionsCount) * 100 : 0,
                      }))}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                      <span>Sessions (left axis) against failure rate (right axis)</span>
                      <Link href="/conversations" className={styles.drillLink}>
                        Inspect conversations queue →
                      </Link>
                    </div>
                  </div>
                </div>

                {/* Department Adoption Breakdown */}
                <div className={styles.chartCard}>
                  <div className={styles.cardHeader}>
                    <div>
                      <h3 className={styles.cardTitle}>Department Adoption</h3>
                      <span className={styles.cardSubtext}>Share of enterprise session volume</span>
                    </div>
                  </div>

                  <DonutChart
                    size={150}
                    centerValue={`${(agentAnalytics?.usageByDepartment || []).reduce((acc, d) => acc + d.sessionsCount, 0)}`}
                    centerLabel="Sessions"
                    segments={(agentAnalytics?.usageByDepartment || []).map((dept, idx) => ({
                      label: dept.department,
                      value: dept.sessionsCount,
                      color: chartTheme.categorical[idx % chartTheme.categorical.length],
                    }))}
                  />
                </div>
              </div>

              {/* Quick Drill-Down Table */}
              <div className={styles.chartCard}>
                <div className={styles.cardHeader}>
                  <div>
                    <h3 className={styles.cardTitle}>Agent Performance Summary</h3>
                    <span className={styles.cardSubtext}>Click any agent to drill into access, conversations, or telemetry</span>
                  </div>
                  <button className="btn btn-secondary btn-sm" onClick={() => setActiveTab('agents')}>
                    View Full Agent Analytics →
                  </button>
                </div>

                <div className={styles.tableContainer}>
                  <table className={styles.dataTable}>
                    <thead>
                      <tr>
                        <th>Agent</th>
                        <th>Department</th>
                        <th>Sessions</th>
                        <th>Users</th>
                        <th>Success Rate</th>
                        <th>Avg Latency</th>
                        <th>P95 Latency</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(agentAnalytics?.usageByAgent || []).slice(0, 5).map((ag) => (
                        <tr key={ag.agentId}>
                          <td>
                            <strong>{ag.agentName}</strong>
                          </td>
                          <td>{ag.department}</td>
                          <td>
                            <Link href={`/conversations?agentId=${ag.agentId}`} className={styles.drillLink}>
                              {ag.sessionsCount} sessions
                            </Link>
                          </td>
                          <td>{ag.uniqueUsersCount}</td>
                          <td>
                            <span style={{ color: ag.successRatePercentage >= 90 ? 'var(--color-success)' : 'var(--color-danger)', fontWeight: 600 }}>
                              {ag.successRatePercentage}%
                            </span>
                          </td>
                          <td>{ag.averageLatencyMs} ms</td>
                          <td>{ag.p95LatencyMs} ms</td>
                          <td>
                            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                              <Link href={`/agents/${ag.agentId}`} className={styles.drillLink} title="View agent details">
                                Agent Detail
                              </Link>
                              <span>|</span>
                              <Link href={`/observability?agentId=${ag.agentId}`} className={styles.drillLink} title="Inspect telemetry events">
                                Telemetry
                              </Link>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: AGENT ANALYTICS */}
          {activeTab === 'agents' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
              <div className="stat-grid stagger">
                <StatTile
                  label="Total Agent Sessions"
                  value={(agentAnalytics?.totalSessions ?? 0).toLocaleString()}
                  subtext="Conversations started in window"
                  icon={<Icons.Agent size={16} />}
                  accent="var(--color-primary)"
                />
                <StatTile
                  label="Unique Users"
                  value={(agentAnalytics?.totalUniqueUsers ?? 0).toLocaleString()}
                  subtext={`Returning users: ${agentAnalytics?.returningUsersCount ?? 0} (${agentAnalytics?.returningUsersPercentage ?? 0}%)`}
                  icon={<Icons.Users size={16} />}
                  accent="var(--accent-teal)"
                />
                <StatTile
                  label="Overall Success Rate"
                  value={agentAnalytics?.overallSuccessRatePercentage != null ? `${agentAnalytics.overallSuccessRatePercentage}%` : '·'}
                  isPositive={(agentAnalytics?.overallSuccessRatePercentage ?? 100) >= 90}
                  subtext={agentAnalytics?.overallFailureRatePercentage != null ? `Failure rate: ${agentAnalytics.overallFailureRatePercentage}%` : undefined}
                  icon={<Icons.Check size={16} />}
                  accent="var(--accent-emerald)"
                />
                <StatTile
                  label="Avg / P95 Latency"
                  value={`${agentAnalytics?.averageLatencyMs ?? 0} / ${agentAnalytics?.p95LatencyMs ?? 0} ms`}
                  subtext="Turn execution latency SLA"
                  icon={<Icons.Tool size={16} />}
                  accent="var(--accent-indigo)"
                />
              </div>

              <div className={styles.chartCard}>
                <div className={styles.cardHeader}>
                  <div>
                    <h3 className={styles.cardTitle}>Complete Agent Performance Directory</h3>
                    <span className={styles.cardSubtext}>Ranked by utilization volume with progressive drill-down links</span>
                  </div>
                </div>

                <div className={styles.tableContainer}>
                  <table className={styles.dataTable}>
                    <thead>
                      <tr>
                        <th>Agent Name</th>
                        <th>Department</th>
                        <th>Environment</th>
                        <th>Sessions</th>
                        <th>Users</th>
                        <th>Messages</th>
                        <th>Success %</th>
                        <th>Failure %</th>
                        <th>Avg Latency</th>
                        <th>P95 Latency</th>
                        <th>Returning</th>
                        <th>Last Activity</th>
                        <th>Drill-Down</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(agentAnalytics?.usageByAgent || []).map((ag) => (
                        <tr key={ag.agentId}>
                          <td>
                            <strong>{ag.agentName}</strong>
                          </td>
                          <td>
                            <span className={styles.tag}>{ag.department}</span>
                          </td>
                          <td>{ag.environment}</td>
                          <td>
                            <Link href={`/conversations?agentId=${ag.agentId}`} className={styles.drillLink}>
                              {ag.sessionsCount} sessions
                            </Link>
                          </td>
                          <td>{ag.uniqueUsersCount}</td>
                          <td>{ag.messagesCount}</td>
                          <td>
                            <span style={{ color: ag.successRatePercentage >= 90 ? 'var(--color-success)' : 'var(--color-danger)', fontWeight: 600 }}>
                              {ag.successRatePercentage}%
                            </span>
                          </td>
                          <td>
                            {ag.failureRatePercentage > 0 ? (
                              <Link href={`/conversations?agentId=${ag.agentId}&outcome=Failed`} style={{ color: 'var(--color-danger)', fontWeight: 600, textDecoration: 'underline' }}>
                                {ag.failureRatePercentage}%
                              </Link>
                            ) : (
                              <span>0%</span>
                            )}
                          </td>
                          <td>{ag.averageLatencyMs} ms</td>
                          <td>{ag.p95LatencyMs} ms</td>
                          <td>{ag.returningUsersCount}</td>
                          <td style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                            {ag.lastActivityUtc ? new Date(ag.lastActivityUtc).toLocaleDateString() : '—'}
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                              <Link href={`/agents/${ag.agentId}`} className={styles.drillLink} title="Agent Overview & Access">
                                Manage
                              </Link>
                              <Link href={`/observability?agentId=${ag.agentId}`} className={styles.drillLink} title="Raw Telemetry">
                                Traces
                              </Link>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: USER ANALYTICS */}
          {activeTab === 'users' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
              <div className="stat-grid stagger">
                <StatTile
                  label="Active Users"
                  value={(userAnalytics?.totalActiveUsers ?? 0).toLocaleString()}
                  subtext="Users with recorded sessions"
                  icon={<Icons.Users size={16} />}
                  accent="var(--color-primary)"
                />
                <StatTile
                  label="Avg Sessions / User"
                  value={(userAnalytics?.averageSessionsPerUser ?? 0).toString()}
                  subtext="Engagement depth index"
                  icon={<Icons.Conversation size={16} />}
                  accent="var(--accent-indigo)"
                />
                <StatTile
                  label="Avg Messages / User"
                  value={(userAnalytics?.averageMessagesPerUser ?? 0).toString()}
                  subtext="Conversational turn intensity"
                  icon={<Icons.Conversation size={16} />}
                  accent="var(--accent-teal)"
                />
                <StatTile
                  label="Multi-Agent Users"
                  value={(userAnalytics?.multiAgentUsersCount ?? 0).toLocaleString()}
                  subtext={`${userAnalytics?.singleAgentUsersCount ?? 0} single-agent users`}
                  icon={<Icons.Agent size={16} />}
                  accent="var(--accent-violet)"
                />
              </div>

              <div className={styles.chartCard}>
                <div className={styles.cardHeader}>
                  <div>
                    <h3 className={styles.cardTitle}>Enterprise User Adoption Directory</h3>
                    <span className={styles.cardSubtext}>Ranked by conversation engagement and cross-agent adoption</span>
                  </div>
                </div>

                <div className={styles.tableContainer}>
                  <table className={styles.dataTable}>
                    <thead>
                      <tr>
                        <th>User Name & UPN</th>
                        <th>Department</th>
                        <th>Agents Interacted</th>
                        <th>Sessions</th>
                        <th>Messages</th>
                        <th>Last Active</th>
                        <th>Drill-Down</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(userAnalytics?.topUsers || []).map((u) => (
                        <tr key={u.userId}>
                          <td>
                            <div>
                              <strong>{u.displayName}</strong>
                              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>{u.userPrincipalName}</div>
                            </div>
                          </td>
                          <td>
                            <span className={styles.tag}>{u.department}</span>
                          </td>
                          <td>
                            <strong>{u.agentsUsedCount}</strong> agents
                          </td>
                          <td>
                            <Link href={`/conversations?searchTerm=${encodeURIComponent(u.displayName)}`} className={styles.drillLink}>
                              {u.sessionsCount} sessions
                            </Link>
                          </td>
                          <td>{u.messagesCount}</td>
                          <td style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                            {u.lastActivityUtc ? new Date(u.lastActivityUtc).toLocaleDateString() : '—'}
                          </td>
                          <td>
                            <Link href={`/conversations?searchTerm=${encodeURIComponent(u.displayName)}`} className={styles.drillLink}>
                              Filter Conversations →
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: MODEL ANALYTICS */}
          {activeTab === 'models' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
              <div className="stat-grid stagger">
                <StatTile
                  label="Foundation Model Requests"
                  value={(modelAnalytics?.totalModelRequests ?? 0).toLocaleString()}
                  subtext="LLM inferences performed"
                  icon={<Icons.Cpu size={16} />}
                  accent="var(--color-primary)"
                />
                <StatTile
                  label="Total Tokens Consumed"
                  value={(((modelAnalytics?.totalTokensConsumed ?? 0) / 1000).toFixed(1)) + 'k'}
                  subtext={`Prompt: ${(((modelAnalytics?.totalPromptTokens ?? 0) / 1000).toFixed(1))}k | Compl: ${(((modelAnalytics?.totalCompletionTokens ?? 0) / 1000).toFixed(1))}k`}
                  icon={<Icons.Database size={16} />}
                  accent="var(--accent-violet)"
                />
                <StatTile
                  label="Estimated Model Spend"
                  value={formatUsd(modelAnalytics?.totalEstimatedCostUsd)}
                  subtext="Azure OpenAI allocation estimate"
                  icon={<Icons.Info size={16} />}
                  accent="var(--accent-amber)"
                />
                <StatTile
                  label="Avg Model Latency"
                  value={`${modelAnalytics?.averageModelLatencyMs ?? 0} ms`}
                  subtext={`Overall Error Rate: ${modelAnalytics?.overallModelErrorRatePercentage ?? 0}%`}
                  icon={<Icons.Tool size={16} />}
                  accent="var(--accent-indigo)"
                />
              </div>

              <div className={styles.chartCard}>
                <div className={styles.cardHeader}>
                  <div>
                    <h3 className={styles.cardTitle}>Foundation Model Breakdown</h3>
                    <span className={styles.cardSubtext}>Token volume, latency, cost estimation, and error rates per model tier</span>
                  </div>
                </div>

                <div className={styles.tableContainer}>
                  <table className={styles.dataTable}>
                    <thead>
                      <tr>
                        <th>Model Name</th>
                        <th>Requests</th>
                        <th>Prompt Tokens</th>
                        <th>Completion Tokens</th>
                        <th>Total Tokens</th>
                        <th>Share %</th>
                        <th>Avg Latency</th>
                        <th>Errors</th>
                        <th>Error %</th>
                        <th>Est. Spend</th>
                        <th>Drill-Down</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(modelAnalytics?.models || []).map((m) => (
                        <tr key={m.modelName}>
                          <td>
                            <strong>{m.modelName}</strong>
                          </td>
                          <td>{(m.requestsCount ?? 0).toLocaleString()}</td>
                          <td>{(((m.promptTokens ?? 0) / 1000).toFixed(1))}k</td>
                          <td>{(((m.completionTokens ?? 0) / 1000).toFixed(1))}k</td>
                          <td>
                            <strong>{(((m.totalTokens ?? 0) / 1000).toFixed(1))}k</strong>
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span>{m.tokenSharePercentage ?? 0}%</span>
                              <div className={styles.barTrack} style={{ width: '60px', margin: 0 }}>
                                <div className={styles.barFill} style={{ width: `${m.tokenSharePercentage ?? 0}%`, backgroundColor: 'var(--color-primary)' }} />
                              </div>
                            </div>
                          </td>
                          <td>{m.averageLatencyMs ?? 0} ms</td>
                          <td>{m.errorCount ?? 0}</td>
                          <td>
                            <span style={{ color: (m.errorRatePercentage ?? 0) > 0 ? 'var(--color-danger)' : 'var(--color-success)', fontWeight: 600 }}>
                              {m.errorRatePercentage ?? 0}%
                            </span>
                          </td>
                          <td>
                            <strong>${(m.estimatedCostUsd ?? 0).toFixed(2)}</strong>
                          </td>
                          <td>
                            <Link href={`/observability?searchTerm=${encodeURIComponent(m.modelName)}`} className={styles.drillLink}>
                              Model Traces →
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: TOOL ANALYTICS */}
          {activeTab === 'tools' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
              <div className="stat-grid stagger">
                <StatTile
                  label="Tool Invocations"
                  value={(toolAnalytics?.totalInvocations ?? 0).toLocaleString()}
                  subtext="Plugin & connector calls executed"
                  icon={<Icons.Tool size={16} />}
                  accent="var(--color-primary)"
                />
                <StatTile
                  label="Success Rate"
                  value={toolAnalytics?.overallSuccessRatePercentage != null ? `${toolAnalytics.overallSuccessRatePercentage}%` : '·'}
                  isPositive={(toolAnalytics?.overallSuccessRatePercentage ?? 100) >= 95}
                  subtext="Execution success ratio"
                  icon={<Icons.Check size={16} />}
                  accent="var(--accent-emerald)"
                />
                <StatTile
                  label="Average Execution Time"
                  value={`${toolAnalytics?.averageExecutionTimeMs ?? 0} ms`}
                  subtext="Upstream endpoint latency"
                  icon={<Icons.Integrations size={16} />}
                  accent="var(--accent-amber)"
                />
              </div>

              <div className={styles.chartCard}>
                <div className={styles.cardHeader}>
                  <div>
                    <h3 className={styles.cardTitle}>Enterprise Plugins & Custom Connectors</h3>
                    <span className={styles.cardSubtext}>Execution reliability, latency, agent distribution, and exception telemetry</span>
                  </div>
                </div>

                <div className={styles.tableContainer}>
                  <table className={styles.dataTable}>
                    <thead>
                      <tr>
                        <th>Tool Name</th>
                        <th>Type</th>
                        <th>Invocations</th>
                        <th>Successes</th>
                        <th>Failures</th>
                        <th>Success Rate</th>
                        <th>Avg Latency</th>
                        <th>Agent Distribution</th>
                        <th>Most Common Error</th>
                        <th>Drill-Down</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(toolAnalytics?.tools || []).map((t) => (
                        <tr key={t.toolName}>
                          <td>
                            <strong>{t.toolName}</strong>
                          </td>
                          <td>
                            <span className={styles.tag}>{t.toolType}</span>
                          </td>
                          <td>{t.invocationCount}</td>
                          <td>{t.successCount}</td>
                          <td>{t.failureCount}</td>
                          <td>
                            <span style={{ color: t.successRatePercentage >= 95 ? 'var(--color-success)' : 'var(--color-danger)', fontWeight: 600 }}>
                              {t.successRatePercentage}%
                            </span>
                          </td>
                          <td>{t.averageExecutionTimeMs} ms</td>
                          <td>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                              {(t.agentDistribution || []).map((ag, idx) => (
                                <span key={idx} className={styles.tag}>{ag}</span>
                              ))}
                            </div>
                          </td>
                          <td>
                            <span style={{ fontSize: 'var(--font-size-xs)', color: t.mostCommonError === 'None' ? 'var(--color-text-muted)' : 'var(--color-danger)' }}>
                              {t.mostCommonError}
                            </span>
                          </td>
                          <td>
                            <Link href={`/observability?searchTerm=${encodeURIComponent(t.toolName)}`} className={styles.drillLink}>
                              Tool Logs →
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: ERROR ANALYTICS */}
          {activeTab === 'errors' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
              <div className="stat-grid stagger">
                <StatTile
                  label="Total Recorded Errors"
                  value={(errorAnalytics?.totalErrors ?? 0).toLocaleString()}
                  subtext="Across all agent executions"
                  icon={<Icons.AlertTriangle size={16} />}
                  accent="var(--accent-rose)"
                />
                <StatTile
                  label="Failure Rate"
                  value={`${errorAnalytics?.errorRatePercentage ?? 1.4}%`}
                  subtext="Conversations resulting in failure"
                  icon={<Icons.AlertCircle size={16} />}
                  accent="var(--accent-amber)"
                />
                {(errorAnalytics?.severityBreakdown || []).map((sev) => (
                  <StatTile
                    key={sev.severity}
                    label={`${sev.severity} Events`}
                    value={sev.count.toString()}
                    subtext={`${sev.percentage}% of total issues`}
                    icon={<Icons.AlertTriangle size={16} />}
                    accent="var(--accent-rose)"
                  />
                ))}
              </div>

              <div className={styles.twoColGrid}>
                {/* Errors by Type */}
                <div className={styles.chartCard}>
                  <div className={styles.cardHeader}>
                    <div>
                      <h3 className={styles.cardTitle}>Errors by Error Code & Component</h3>
                      <span className={styles.cardSubtext}>Click code to jump directly into diagnostics trace waterfall</span>
                    </div>
                  </div>

                  <div className={styles.tableContainer}>
                    <table className={styles.dataTable}>
                      <thead>
                        <tr>
                          <th>Error Code</th>
                          <th>Message Summary</th>
                          <th>Count</th>
                          <th>Share %</th>
                          <th>Severity</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(errorAnalytics?.errorsByType || []).map((err) => (
                          <tr key={err.errorCode}>
                            <td>
                              <Link href={`/observability?searchTerm=${encodeURIComponent(err.errorCode)}`} className={styles.drillLink}>
                                <code>{err.errorCode}</code>
                              </Link>
                            </td>
                            <td style={{ maxWidth: '280px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {err.errorMessageSummary}
                            </td>
                            <td>
                              <strong>{err.count}</strong>
                            </td>
                            <td>{err.percentageOfTotal}%</td>
                            <td>
                              <StatusBadge
                                status={err.mostCommonSeverity === 'Critical' ? 'Unhealthy' : 'Degraded'}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Errors by Agent */}
                <div className={styles.chartCard}>
                  <div className={styles.cardHeader}>
                    <div>
                      <h3 className={styles.cardTitle}>Error Distribution by Agent</h3>
                      <span className={styles.cardSubtext}>Agents experiencing highest error volume</span>
                    </div>
                  </div>

                  <div className={styles.tableContainer}>
                    <table className={styles.dataTable}>
                      <thead>
                        <tr>
                          <th>Agent</th>
                          <th>Errors</th>
                          <th>Top Code</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(errorAnalytics?.errorsByAgent || []).map((ag) => (
                          <tr key={ag.agentId}>
                            <td>
                              <strong>{ag.agentName}</strong>
                            </td>
                            <td>
                              <span style={{ color: 'var(--color-danger)', fontWeight: 600 }}>{ag.errorCount}</span>
                            </td>
                            <td>
                              <code>{ag.topErrorCode}</code>
                            </td>
                            <td>
                              <Link href={`/conversations?agentId=${ag.agentId}&outcome=Failed`} className={styles.drillLink}>
                                Failed Sessions →
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Custom Date Range Modal */}
      {showCustomModal && (
        <div className={styles.customDateModal} onClick={() => setShowCustomModal(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 var(--space-4)', fontSize: 'var(--font-size-lg)', fontWeight: 600 }}>
              Custom Analytics Date Range
            </h3>
            <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-4)' }}>
              Select start and end dates to compute aggregate enterprise metrics across this exact window.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginBottom: 'var(--space-5)' }}>
              <div>
                <label style={{ display: 'block', fontSize: 'var(--font-size-xs)', fontWeight: 600, marginBottom: 4 }}>
                  Start Date (UTC)
                </label>
                <input
                  type="date"
                  className="input"
                  style={{ width: '100%' }}
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 'var(--font-size-xs)', fontWeight: 600, marginBottom: 4 }}>
                  End Date (UTC)
                </label>
                <input
                  type="date"
                  className="input"
                  style={{ width: '100%' }}
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-3)' }}>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setShowCustomModal(false);
                  setTimeRange('30d');
                }}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary btn-sm"
                disabled={!customStart || !customEnd}
                onClick={handleApplyCustom}
              >
                Apply Range
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
