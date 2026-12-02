'use client';

import React, { useState, useEffect, useCallback, Suspense, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { StatusBadge } from '../../components/StatusBadge';
import { PageHeader } from '../../components/PageHeader';
import { StatTile } from '../../components/StatTile';
import { DonutChart, SparklineAreaChart } from '../../components/TelemetryCharts';
import { Modal } from '../../components/Modal';
import { Icons } from '../../components/icons';
import { apiClient, getActivePlatformRole, getActiveUser } from '../../lib/api-client';
import { mockAnalyticsOverview } from '../../lib/mock-data';
import {
  Conversation,
  Transcript,
  Agent,
  User,
  PagedResult,
  ConversationOutcome,
  ConversationStatus,
  ChatMessage,
} from '../../types';
import styles from './conversations.module.css';

export function OutcomeBadge({ outcome }: { outcome?: ConversationOutcome }) {
  if (!outcome) return null;

  switch (outcome) {
    case 'Resolved':
      return <span className={`${styles.outcomeBadge} ${styles.outcomeResolved}`}>Resolved</span>;
    case 'Escalated':
      return <span className={`${styles.outcomeBadge} ${styles.outcomeEscalated}`}>Escalated</span>;
    case 'Abandoned':
      return <span className={`${styles.outcomeBadge} ${styles.outcomeAbandoned}`}>Abandoned</span>;
    case 'Failed':
      return <span className={`${styles.outcomeBadge} ${styles.outcomeFailed}`}>Failed</span>;
    default:
      return <span className={styles.outcomeBadge}>{outcome}</span>;
  }
}

function formatDuration(durationMs?: number): string {
  if (!durationMs || durationMs <= 0) return '0s';
  const totalSeconds = Math.round(durationMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) return `${seconds}s`;
  return `${minutes}m ${seconds.toString().padStart(2, '0')}s`;
}

function formatTimestamp(isoString?: string): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  return date.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function ConversationsContent() {
  const searchParams = useSearchParams();
  const initialSessionId = searchParams.get('sessionId');
  const initialAgentId = searchParams.get('agentId');

  // Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAgentId, setSelectedAgentId] = useState<string>(initialAgentId || 'all');
  const [selectedUserId, setSelectedUserId] = useState<string>('all');
  const [selectedOutcome, setSelectedOutcome] = useState<ConversationOutcome | 'all'>('all');
  const [selectedStatus, setSelectedStatus] = useState<ConversationStatus | 'all'>('all');
  const [dateRangeFilter, setDateRangeFilter] = useState<'all' | '24h' | '7d' | '30d'>('all');

  // Data States
  const [conversationsData, setConversationsData] = useState<PagedResult<Conversation>>({
    items: [],
    pageNumber: 1,
    pageSize: 15,
    totalCount: 0,
    totalPages: 1,
    hasPreviousPage: false,
    hasNextPage: false,
  });
  const [agents, setAgents] = useState<Agent[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null);
  const selectedConvIdRef = React.useRef<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pageNumber, setPageNumber] = useState(1);

  // Inspector & Progressive Disclosure States
  const [expandedMessageIds, setExpandedMessageIds] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState<'chat' | 'forensic'>('chat');
  const [isUnmasked, setIsUnmasked] = useState(false);

  // PII Unmask Modal State
  const [isPiiModalOpen, setIsPiiModalOpen] = useState(false);
  const [piiReason, setPiiReason] = useState('');

  const currentRole = getActivePlatformRole();
  const currentUser = getActiveUser();

  const canUnmask =
    currentRole === 'GlobalAdmin' ||
    currentRole === 'Platform Administrator' ||
    currentRole === 'Auditor' ||
    currentRole === 'ComplianceAuditor';

  // Load Agents and Users for Filters
  useEffect(() => {
    async function loadFilterOptions() {
      try {
        const [agentRes, userRes] = await Promise.all([
          apiClient.getAgents({ pageSize: 50 }),
          apiClient.getUsers({ pageSize: 50 }),
        ]);
        setAgents(agentRes.items || []);
        setUsers(userRes.items || []);
      } catch (err) {
        console.error('Failed to load filter lookups', err);
      }
    }
    loadFilterOptions();
  }, []);

  // Calculate ISO date string for range filter
  const fromUtcFilter = useMemo(() => {
    if (dateRangeFilter === 'all') return undefined;
    const now = new Date();
    if (dateRangeFilter === '24h') now.setHours(now.getHours() - 24);
    if (dateRangeFilter === '7d') now.setDate(now.getDate() - 7);
    if (dateRangeFilter === '30d') now.setDate(now.getDate() - 30);
    return now.toISOString();
  }, [dateRangeFilter]);

  // Fetch complete conversation detail including messages, technical metadata and transcript
  const handleSelectConversation = useCallback(async (conversationId: string) => {
    selectedConvIdRef.current = conversationId;
    setDetailLoading(true);
    setIsUnmasked(false);
    setExpandedMessageIds(new Set());
    try {
      const detail = await apiClient.getConversationById(conversationId, 'Session Review Inspection');
      if (detail) {
        if (!detail.transcript) {
          try {
            const tr = await apiClient.getTranscript(conversationId);
            if (tr) detail.transcript = tr;
          } catch {}
        }
        setSelectedConv(detail);
      }
    } catch (err) {
      console.error('Failed to fetch conversation details', err);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  // Load Conversations List
  const loadConversations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.getConversations(
        {
          searchTerm: searchTerm.trim() || undefined,
          agentId: selectedAgentId !== 'all' ? selectedAgentId : undefined,
          userId: selectedUserId !== 'all' ? selectedUserId : undefined,
          outcome: selectedOutcome !== 'all' ? selectedOutcome : undefined,
          status: selectedStatus !== 'all' ? selectedStatus : undefined,
          fromUtc: fromUtcFilter,
        },
        { pageNumber, pageSize: 15 }
      );
      setConversationsData(res);

      // Auto-select if requested via URL or first item on page load if none selected
      const items = res.items || [];
      if (items.length > 0) {
        if (initialSessionId) {
          const match = items.find((c) => c.id === initialSessionId);
          if (match) {
            handleSelectConversation(match.id);
            return;
          }
        }
        const currentId = selectedConvIdRef.current;
        if (!currentId || !items.some((c) => c.id === currentId)) {
          handleSelectConversation(items[0].id);
        }
      } else {
        selectedConvIdRef.current = null;
        setSelectedConv(null);
      }
    } catch (err) {
      console.error('Failed to load conversations', err);
    } finally {
      setLoading(false);
    }
  }, [searchTerm, selectedAgentId, selectedUserId, selectedOutcome, selectedStatus, fromUtcFilter, pageNumber, initialSessionId, handleSelectConversation]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const toggleMetadataExpansion = (messageId: string) => {
    setExpandedMessageIds((prev) => {
      const next = new Set(prev);
      if (next.has(messageId)) {
        next.delete(messageId);
      } else {
        next.add(messageId);
      }
      return next;
    });
  };

  const handleRequestUnmask = () => {
    if (!canUnmask) {
      alert(
        'Access Denied: Unmasking sensitive PII requires "transcripts.unmask_pii" permission (Auditor or Platform Administrator).'
      );
      return;
    }
    setIsPiiModalOpen(true);
  };

  const handleConfirmUnmask = async () => {
    if (!piiReason.trim()) {
      alert('A compliance audit justification is strictly required to unmask dialogue.');
      return;
    }

    if (selectedConv?.transcript) {
      await apiClient.logTranscriptInspection(selectedConv.transcript.id, true, piiReason.trim());
    }
    if (selectedConv) {
      try {
        const unmasked = await apiClient.getTranscript(selectedConv.id, piiReason.trim(), true);
        if (unmasked) {
          setSelectedConv((prev) => (prev ? { ...prev, transcript: unmasked } : prev));
        }
      } catch (err) {
        console.error('Failed to retrieve unmasked transcript', err);
      }
    }
    setIsUnmasked(true);
    setIsPiiModalOpen(false);
    setPiiReason('');
    alert('Unmasked viewing authorized. An immutable audit record has been logged in the governance audit trail.');
  };

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedAgentId('all');
    setSelectedUserId('all');
    setSelectedOutcome('all');
    setSelectedStatus('all');
    setDateRangeFilter('all');
    setPageNumber(1);
  };

  // Derived telemetry
  const listItems = conversationsData.items || [];

  const outcomeOf = (c: Conversation): ConversationOutcome => {
    if (c.outcome) return c.outcome;
    if (c.status === 'ErrorTerminated') return 'Failed';
    if (c.status === 'Abandoned') return 'Abandoned';
    if (typeof c.sentimentScore === 'number' && c.sentimentScore < 0) return 'Escalated';
    return 'Resolved';
  };

  const outcomeCounts = listItems.reduce<Record<string, number>>((acc, c) => {
    const o = outcomeOf(c);
    acc[o] = (acc[o] || 0) + 1;
    return acc;
  }, {});
  const resolvedCount = outcomeCounts.Resolved || 0;
  const escalatedCount = outcomeCounts.Escalated || 0;
  const failedCount = outcomeCounts.Failed || 0;
  const abandonedCount = outcomeCounts.Abandoned || 0;
  const piiCount = listItems.filter((c) => c.hasPiiDetected).length;

  const outcomeSegments = [
    { label: 'Resolved', value: resolvedCount, color: 'var(--accent-emerald)' },
    { label: 'Escalated', value: escalatedCount, color: 'var(--accent-amber)' },
    { label: 'Failed', value: failedCount, color: 'var(--accent-rose)' },
    { label: 'Abandoned', value: abandonedCount, color: 'var(--accent-slate)' },
  ].filter((s) => s.value > 0);

  const volumeSeries = mockAnalyticsOverview.agentAnalytics.activityOverTime.map((p) => ({
    label: p.label,
    value: p.sessionsCount,
  }));

  return (
    <div className={styles.container}>
      <PageHeader
        eyebrow="Observability & Forensics"
        title="Conversations & Transcripts"
        description="Multi-tenant conversation observability, natural chat replay, progressive technical metadata, and audited transcript access."
      >
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={resetFilters}
          title="Reset all filters"
        >
          ↺ Reset Filters
        </button>
      </PageHeader>

      {/* KPI rail */}
      <div className="stat-grid stagger">
        <StatTile
          label="Total Sessions"
          value={conversationsData.totalCount.toLocaleString()}
          subtext="matching filters"
          icon={<Icons.Conversation size={16} />}
          accent="var(--accent-blue)"
        />
        <StatTile
          label="Resolved"
          value={resolvedCount}
          subtext="successful outcomes"
          icon={<Icons.Check size={16} />}
          accent="var(--accent-emerald)"
        />
        <StatTile
          label="Escalated"
          value={escalatedCount}
          subtext="human handoff"
          icon={<Icons.Users size={16} />}
          accent="var(--accent-amber)"
        />
        <StatTile
          label="Failed"
          value={failedCount}
          subtext="terminated in error"
          icon={<Icons.AlertTriangle size={16} />}
          accent="var(--accent-rose)"
        />
        <StatTile
          label="PII Flagged"
          value={piiCount}
          subtext="need review"
          icon={<Icons.Shield size={16} />}
          accent="var(--accent-violet)"
        />
      </div>

      {/* Visual telemetry */}
      <div className="grid grid-2-1">
        <section className="panel animate-in">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">
                <Icons.Observability size={16} /> Conversation Volume
              </h3>
              <p className="panel-subtitle">Sessions per day across the fleet · last 14 days</p>
            </div>
          </div>
          <div className="panel-body">
            <SparklineAreaChart
              data={volumeSeries}
              color="var(--accent-blue)"
              unit=" sessions"
              height={170}
              title="conversation-volume"
            />
          </div>
        </section>

        <section className="panel animate-in">
          <div className="panel-header">
            <h3 className="panel-title">
              <Icons.Info size={16} /> Outcome Distribution
            </h3>
          </div>
          <div className="panel-body">
            {outcomeSegments.length === 0 ? (
              <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                No sessions on this page.
              </span>
            ) : (
              <DonutChart
                segments={outcomeSegments}
                centerValue={String(listItems.length)}
                centerLabel="sessions"
                size={132}
              />
            )}
          </div>
        </section>
      </div>

      {/* Filter Toolbar */}
      <div className={styles.filterCard}>
        <div className={styles.filterRow}>
          {/* Search */}
          <div className={styles.filterGroup} style={{ flex: 1, minWidth: 240 }}>
            <span className={styles.filterLabel}>Search:</span>
            <input
              type="text"
              className={`${styles.filterInput} ${styles.searchInput}`}
              placeholder="Search content, conversation ID, correlation ID..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPageNumber(1);
              }}
            />
          </div>

          {/* Agent Filter */}
          <div className={styles.filterGroup}>
            <span className={styles.filterLabel}>Agent:</span>
            <select
              className={styles.filterSelect}
              value={selectedAgentId}
              onChange={(e) => {
                setSelectedAgentId(e.target.value);
                setPageNumber(1);
              }}
            >
              <option value="all">All Fleet Agents</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.displayName}
                </option>
              ))}
            </select>
          </div>

          {/* User Filter */}
          <div className={styles.filterGroup}>
            <span className={styles.filterLabel}>User:</span>
            <select
              className={styles.filterSelect}
              value={selectedUserId}
              onChange={(e) => {
                setSelectedUserId(e.target.value);
                setPageNumber(1);
              }}
            >
              <option value="all">All Users</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.displayName}
                </option>
              ))}
            </select>
          </div>

          {/* Outcome Filter */}
          <div className={styles.filterGroup}>
            <span className={styles.filterLabel}>Outcome:</span>
            <select
              className={styles.filterSelect}
              value={selectedOutcome}
              onChange={(e) => {
                setSelectedOutcome(e.target.value as any);
                setPageNumber(1);
              }}
            >
              <option value="all">All Outcomes</option>
              <option value="Resolved">Resolved</option>
              <option value="Escalated">Escalated</option>
              <option value="Abandoned">Abandoned</option>
              <option value="Failed">Failed</option>
            </select>
          </div>

          {/* Status Filter */}
          <div className={styles.filterGroup}>
            <span className={styles.filterLabel}>Status:</span>
            <select
              className={styles.filterSelect}
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value as any);
                setPageNumber(1);
              }}
            >
              <option value="all">All Statuses</option>
              <option value="Completed">Completed</option>
              <option value="Active">Active</option>
              <option value="ErrorTerminated">ErrorTerminated</option>
              <option value="Abandoned">Abandoned</option>
            </select>
          </div>

          {/* Date Range */}
          <div className={styles.filterGroup}>
            <span className={styles.filterLabel}>Date Range:</span>
            <select
              className={styles.filterSelect}
              value={dateRangeFilter}
              onChange={(e) => {
                setDateRangeFilter(e.target.value as any);
                setPageNumber(1);
              }}
            >
              <option value="all">All Time</option>
              <option value="24h">Last 24 Hours</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Two-Column Layout: Table List + Progressive Drawer */}
      <div className={selectedConv ? styles.contentLayoutWithDrawer : styles.contentLayout}>
        {/* Left / Main Table */}
        <div className={styles.tableCard}>
          <div className={styles.tableHeaderBar}>
            <span className={styles.tableTitle}>Conversations Queue ({conversationsData.totalCount})</span>
            <div className={styles.tablePagination}>
              <span>
                Page {conversationsData.pageNumber} of {conversationsData.totalPages || 1}
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!conversationsData.hasPreviousPage}
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                style={{ padding: '2px 8px', fontSize: '11px' }}
              >
                ◀ Prev
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!conversationsData.hasNextPage}
                onClick={() => setPageNumber((p) => p + 1)}
                style={{ padding: '2px 8px', fontSize: '11px' }}
              >
                Next ▶
              </button>
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Conversation ID</th>
                  <th>Agent</th>
                  <th>User</th>
                  <th>Started</th>
                  <th>Duration</th>
                  <th>Messages</th>
                  <th>Outcome</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', padding: 'var(--space-8)', color: 'var(--color-text-muted)' }}>
                      Loading conversations...
                    </td>
                  </tr>
                ) : (conversationsData.items || []).length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', padding: 'var(--space-8)', color: 'var(--color-text-muted)' }}>
                      No conversations found matching filters.
                    </td>
                  </tr>
                ) : (
                  conversationsData.items.map((conv) => {
                    const isSelected = selectedConv?.id === conv.id;
                    const agent = agents.find((a) => a.id === conv.agentId);
                    const user = users.find((u) => u.id === conv.userId);
                    const displayId = conv.externalIdentifier || conv.id.slice(0, 12);

                    return (
                      <tr
                        key={conv.id}
                        className={`${styles.tableRow} ${isSelected ? styles.tableRowActive : ''}`}
                        onClick={() => handleSelectConversation(conv.id)}
                      >
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span className={styles.monoText} style={{ fontWeight: 600, color: 'var(--color-primary)' }}>
                              {displayId}
                            </span>
                            <span style={{ fontSize: '10px', color: 'var(--color-text-muted)' }}>
                              {conv.channel}
                            </span>
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>
                            {conv.agentName || agent?.displayName || 'Copilot Agent'}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span>{conv.userName || user?.displayName || 'Anonymous User'}</span>
                            {user?.email && (
                              <span style={{ fontSize: '10px', color: 'var(--color-text-muted)' }}>
                                {user.email}
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <span style={{ whiteSpace: 'nowrap' }}>{formatTimestamp(conv.startedAtUtc)}</span>
                        </td>
                        <td>
                          <span>{formatDuration(conv.durationMs)}</span>
                        </td>
                        <td>
                          <span className="badge badge-secondary" style={{ fontSize: '11px' }}>
                            {conv.messageCount} turns
                          </span>
                        </td>
                        <td>
                          <OutcomeBadge outcome={conv.outcome} />
                        </td>
                        <td>
                          <StatusBadge status={conv.status} />
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectConversation(conv.id);
                            }}
                            style={{ padding: '3px 8px', fontSize: '11px' }}
                          >
                            Inspect ↗
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right / Detail Inspector Panel */}
        {selectedConv && (
          <div className={styles.drawerCard}>
            {/* Drawer Header */}
            <div className={styles.drawerHeader}>
              <div className={styles.drawerTitleRow}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 700, margin: 0 }}>
                    Session: {selectedConv.externalIdentifier || selectedConv.id.slice(0, 10)}
                  </h3>
                  <OutcomeBadge outcome={selectedConv.outcome} />
                  <StatusBadge status={selectedConv.status} />
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setSelectedConv(null)}
                  title="Close Inspector"
                  style={{ padding: '4px 8px', display: 'flex', alignItems: 'center' }}
                >
                  <Icons.Close size={14} />
                </button>
              </div>

              {/* High Level Session Attributes */}
              <div className={styles.drawerMetaGrid}>
                <div>
                  <strong>Agent:</strong> {selectedConv.agentName || 'Copilot Agent'}
                </div>
                <div>
                  <strong>User:</strong> {selectedConv.userName || 'Corporate Employee'}
                </div>
                <div>
                  <strong>Started:</strong> {formatTimestamp(selectedConv.startedAtUtc)}
                </div>
                <div>
                  <strong>Ended:</strong> {formatTimestamp(selectedConv.endedAtUtc)}
                </div>
                <div>
                  <strong>Duration:</strong> {formatDuration(selectedConv.durationMs)}
                </div>
                <div>
                  <strong>Messages:</strong> {selectedConv.messageCount} turns
                </div>
              </div>

              {/* Privacy & Governance Notice Banner */}
              <div className={styles.privacyBanner}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <span>
                    Classification:{' '}
                    <strong>{selectedConv.transcript?.dataClassification || 'Internal'}</strong>
                  </span>
                  {selectedConv.isAuditLogged && (
                    <span className={styles.auditBadge}>TRANSCRIPT_VIEWED Audited</span>
                  )}
                  {selectedConv.transcript?.isRedacted && (
                    <span className="badge badge-warning" style={{ fontSize: '10px' }}>
                      PII Masked
                    </span>
                  )}
                </div>

                {selectedConv.transcript?.hasPiiDetected && (
                  <div>
                    {canUnmask ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => (isUnmasked ? setIsUnmasked(false) : handleRequestUnmask())}
                        style={{ fontSize: '10px', padding: '2px 6px' }}
                      >
                        {isUnmasked ? 'Re-mask' : 'Unmask (Auditor)'}
                      </button>
                    ) : (
                      <span style={{ fontSize: '10px', color: 'var(--color-text-muted)' }}>
                        Protected
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Security Warning if Transcript Access Denied */}
              {selectedConv.isTranscriptAccessAllowed === false && (
                <div
                  style={{
                    backgroundColor: 'rgba(239, 68, 68, 0.08)',
                    border: '1px solid rgba(239, 68, 68, 0.25)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '8px 12px',
                    fontSize: '11px',
                    color: '#dc2626',
                  }}
                >
                  <strong>Transcript Restricted:</strong> Your current application role (
                  {currentRole}) does not have permission to read full transcripts for this agent session.
                  Only authorized Agent Owners, Platform Administrators, and Compliance Auditors may view
                  dialogue transcripts.
                </div>
              )}

              {/* Tabs: Natural Dialogue vs Forensic Raw */}
              <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 4 }}>
                <button
                  type="button"
                  className={`btn ${activeTab === 'chat' ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                  onClick={() => setActiveTab('chat')}
                  style={{ fontSize: '11px', padding: '3px 10px' }}
                >
                  Natural Dialogue ({selectedConv.messages?.length || 0})
                </button>
                <button
                  type="button"
                  className={`btn ${activeTab === 'forensic' ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                  onClick={() => setActiveTab('forensic')}
                  style={{ fontSize: '11px', padding: '3px 10px' }}
                >
                  Forensic Transcript
                </button>
              </div>
            </div>

            {/* Drawer Body */}
            {detailLoading ? (
              <div style={{ padding: 'var(--space-8)', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                Loading session replay...
              </div>
            ) : activeTab === 'chat' ? (
              /* Natural Conversation Turns */
              <div className={styles.messagesContainer}>
                {(selectedConv.messages || []).length === 0 ? (
                  <div style={{ textAlign: 'center', color: 'var(--color-text-muted)', margin: 'auto' }}>
                    No messages recorded for this session.
                  </div>
                ) : (
                  selectedConv.messages!.map((msg) => {
                    const isUser = msg.senderType === 'User';
                    const isExpanded = expandedMessageIds.has(msg.id);

                    // Check if this turn has technical metadata
                    const hasMetadata =
                      msg.modelName ||
                      msg.latencyMs ||
                      msg.totalTokens ||
                      (msg.toolCalls && msg.toolCalls.length > 0) ||
                      (msg.knowledgeSources && msg.knowledgeSources.length > 0) ||
                      msg.correlationId;

                    return (
                      <div
                        key={msg.id}
                        className={`${styles.messageRow} ${isUser ? styles.messageRowUser : styles.messageRowAgent}`}
                      >
                        {/* Header: Sender & Timestamp */}
                        <div className={styles.messageMeta}>
                          <span style={{ fontWeight: 600 }}>
                            {isUser
                              ? selectedConv.userName || 'Corporate Employee'
                              : `${selectedConv.agentName || 'Copilot Agent'} (Agent)`}
                          </span>
                          <span>•</span>
                          <span>{formatTimestamp(msg.timestampUtc)}</span>
                          {msg.latencyMs && (
                            <span className="badge badge-info" style={{ fontSize: '9px' }}>
                              {msg.latencyMs}ms
                            </span>
                          )}
                        </div>

                        {/* Speech Bubble */}
                        <div
                          className={`${styles.messageBubble} ${
                            isUser ? styles.bubbleUser : styles.bubbleAgent
                          }`}
                        >
                          {msg.contentSnippet}
                        </div>

                        {/* Collapsible Technical Metadata (Progressive Disclosure) */}
                        {hasMetadata && (
                          <div className={styles.techMetadataAccordion}>
                            <div
                              className={styles.techMetadataHeader}
                              onClick={() => toggleMetadataExpansion(msg.id)}
                            >
                              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <Icons.Tool size={13} />
                                <span>
                                  Technical Metadata
                                  {!isExpanded && msg.modelName && ` (${msg.modelName})`}
                                  {!isExpanded && msg.toolCalls && msg.toolCalls.length > 0 && ` • ${msg.toolCalls.length} tools`}
                                </span>
                              </span>
                              <span style={{ fontSize: '10px', color: 'var(--color-text-muted)' }}>
                                {isExpanded ? 'Collapse' : 'Expand'}
                              </span>
                            </div>

                            {isExpanded && (
                              <div className={styles.techMetadataBody}>
                                {/* Latency & Model & Tokens */}
                                <div className={styles.techMetricRow}>
                                  {msg.modelName && (
                                    <div>
                                      <strong>Model:</strong> <code>{msg.modelName}</code>
                                    </div>
                                  )}
                                  {msg.latencyMs && (
                                    <div>
                                      <strong>Latency:</strong> {msg.latencyMs}ms
                                    </div>
                                  )}
                                  {msg.totalTokens && (
                                    <div>
                                      <strong>Tokens:</strong> {msg.totalTokens} (P: {msg.promptTokens || 0} / C:{' '}
                                      {msg.completionTokens || 0})
                                    </div>
                                  )}
                                </div>

                                {/* Correlation ID */}
                                {msg.correlationId && (
                                  <div style={{ color: 'var(--color-text-muted)' }}>
                                    <strong>Correlation ID:</strong>{' '}
                                    <code className={styles.monoText}>{msg.correlationId}</code>
                                  </div>
                                )}

                                {/* Tool Invocations */}
                                {msg.toolCalls && msg.toolCalls.length > 0 && (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                    <span style={{ fontWeight: 600, color: 'var(--color-copilot)', display: 'flex', alignItems: 'center', gap: 4 }}>
                                      <Icons.Tool size={12} /> Tool Invocations ({msg.toolCalls.length}):
                                    </span>
                                    {msg.toolCalls.map((t, idx) => (
                                      <div key={idx} className={styles.toolCard}>
                                        <div
                                          style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                          }}
                                        >
                                          <strong>{t.toolName}</strong>
                                          <div style={{ display: 'flex', gap: 4 }}>
                                            <span className="badge badge-published" style={{ fontSize: '9px' }}>
                                              {t.executionTimeMs}ms
                                            </span>
                                            <span
                                              className={`badge ${
                                                t.isSuccess ? 'badge-published' : 'badge-danger'
                                              }`}
                                              style={{ fontSize: '9px' }}
                                            >
                                              {t.isSuccess ? 'HTTP 200' : `HTTP ${t.httpStatus || 500}`}
                                            </span>
                                          </div>
                                        </div>
                                        {t.requestPayloadSummary && (
                                          <div className={styles.monoText}>
                                            <strong>Req:</strong> {t.requestPayloadSummary}
                                          </div>
                                        )}
                                        {t.responsePayloadSummary && (
                                          <div className={styles.monoText}>
                                            <strong>Resp:</strong> {t.responsePayloadSummary}
                                          </div>
                                        )}
                                        {t.errorMessage && (
                                          <div className={styles.monoText} style={{ color: '#dc2626' }}>
                                            <strong>Error:</strong> {t.errorMessage}
                                          </div>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                )}

                                {/* Knowledge Retrieval */}
                                {msg.knowledgeSources && msg.knowledgeSources.length > 0 && (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                    <span style={{ fontWeight: 600, color: '#059669', display: 'flex', alignItems: 'center', gap: 4 }}>
                                      <Icons.Book size={12} /> Grounding Knowledge Retrieval ({msg.knowledgeSources.length}):
                                    </span>
                                    {msg.knowledgeSources.map((k, idx) => (
                                      <div key={idx} className={styles.knowledgeCard}>
                                        <div
                                          style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                          }}
                                        >
                                          <strong>{k.sourceName}</strong>
                                          <span className="badge badge-published" style={{ fontSize: '9px' }}>
                                            {Math.round((k.confidenceScore || 0) * 100)}% Confidence
                                          </span>
                                        </div>
                                        <div style={{ color: 'var(--color-text-muted)' }}>
                                          Type: <code>{k.sourceType}</code> • Docs Retrieved:{' '}
                                          <strong>{k.documentsRetrieved}</strong> • Duration: {k.durationMs}ms
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                {/* Telemetry Event IDs */}
                                {msg.telemetryEventIds && msg.telemetryEventIds.length > 0 && (
                                  <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
                                    <span style={{ color: 'var(--color-text-muted)' }}>Telemetry Traces:</span>
                                    {msg.telemetryEventIds.map((tid, idx) => (
                                      <span key={idx} className="badge badge-secondary" style={{ fontSize: '9px' }}>
                                        {tid}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              /* Forensic Raw Transcript JSON */
              <div style={{ padding: 'var(--space-4) var(--space-5)', overflowY: 'auto', flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 'var(--space-2)' }}>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                    Raw Dataverse Ingested Dialogue:
                  </span>
                  {selectedConv.transcript?.lastAuditedAccessUtc && (
                    <span style={{ fontSize: '10px', color: 'var(--color-text-muted)' }}>
                      Last Audited: {formatTimestamp(selectedConv.transcript.lastAuditedAccessUtc)}
                    </span>
                  )}
                </div>
                <pre
                  style={{
                    backgroundColor: 'var(--color-bg-subtle)',
                    padding: 'var(--space-4)',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '11px',
                    fontFamily: 'var(--font-family-mono)',
                    color: 'var(--color-text-primary)',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-all',
                    maxHeight: 500,
                    overflowY: 'auto',
                    border: '1px solid var(--color-border-subtle)',
                  }}
                >
                  {isUnmasked
                    ? selectedConv.transcript?.rawTranscriptJson || 'No transcript record found.'
                    : selectedConv.transcript?.maskedTranscriptJson ||
                      selectedConv.transcript?.rawTranscriptJson ||
                      'No transcript record found.'}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>

      {/* PII Unmask Justification Modal */}
      <Modal
        isOpen={isPiiModalOpen}
        onClose={() => setIsPiiModalOpen(false)}
        title="Compliance Auditor: Unmask Sensitive Data"
        subtitle="Viewing unmasked transcripts requires business justification and is recorded in the permanent audit trail."
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setIsPiiModalOpen(false)}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={handleConfirmUnmask}>
              Authorize & Unmask
            </button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <label style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600 }}>
            Audit Justification / Ticket Reference *
          </label>
          <textarea
            value={piiReason}
            onChange={(e) => setPiiReason(e.target.value)}
            placeholder="e.g. Incident INC-8821: Investigating customer account discrepancy reported to compliance"
            rows={3}
            style={{
              width: '100%',
              padding: '8px 12px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border-default)',
              fontSize: 'var(--font-size-sm)',
              outline: 'none',
            }}
          />
          <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
            Your Entra ID principal, timestamp, client IP, and justification will be immutably recorded as a
            TRANSCRIPT_PII_UNMASKED event in the enterprise audit repository.
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default function ConversationsPage() {
  return (
    <Suspense
      fallback={
        <div style={{ padding: 'var(--space-8)', textAlign: 'center' }}>
          Loading conversation & transcript forensics...
        </div>
      }
    >
      <ConversationsContent />
    </Suspense>
  );
}
