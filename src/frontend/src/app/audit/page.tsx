'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '../../components/PageHeader';
import { StatTile } from '../../components/StatTile';
import { DonutChart, HorizontalBarGauge } from '../../components/TelemetryCharts';
import { DataTable, ColumnDef } from '../../components/DataTable';
import { Pagination } from '../../components/Pagination';
import { apiClient } from '../../lib/api-client';
import { Icons } from '../../components/icons';
import { AuditEvent, AuditOverview, AuditFilterParams, PagedResult } from '../../types';
import styles from './audit.module.css';

const ACCENTS = [
  'var(--accent-blue)',
  'var(--accent-violet)',
  'var(--accent-teal)',
  'var(--accent-amber)',
  'var(--accent-rose)',
];

const CANONICAL_ACTIONS = [
  'USER_LOGIN',
  'AGENT_CREATED',
  'AGENT_UPDATED',
  'AGENT_DELETED',
  'AGENT_PUBLISHED',
  'AGENT_SHARED',
  'AGENT_ACCESS_REVOKED',
  'AGENT_OWNER_CHANGED',
  'AGENT_PERMISSION_CHANGED',
  'RBAC_ROLE_CREATED',
  'RBAC_ROLE_UPDATED',
  'RBAC_ROLE_ASSIGNED',
  'RBAC_ROLE_REVOKED',
  'TRANSCRIPT_VIEWED',
  'AGENT_ACCESSED',
  'ADMIN_CONFIGURATION_CHANGED'
];

export default function AuditPage() {
  const [data, setData] = useState<PagedResult<AuditEvent>>({
    items: [],
    pageNumber: 1,
    pageSize: 20,
    totalCount: 0,
    totalPages: 1,
    hasPreviousPage: false,
    hasNextPage: false,
  });
  const [overview, setOverview] = useState<AuditOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [overviewLoading, setOverviewLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [timeRange, setTimeRange] = useState('30d');
  const [actionFilter, setActionFilter] = useState('');
  const [resourceFilter, setResourceFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [actorFilter, setActorFilter] = useState('');
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Selected event for forensic inspection drawer
  const [selectedEvent, setSelectedEvent] = useState<AuditEvent | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const loadAuditData = useCallback(async () => {
    setLoading(true);
    try {
      const filters: AuditFilterParams = {
        pageNumber,
        pageSize,
        searchTerm: searchTerm.trim() || undefined,
        timeRange: timeRange || undefined,
        action: actionFilter || undefined,
        resource: resourceFilter || undefined,
        severity: severityFilter || undefined,
        actor: actorFilter.trim() || undefined,
      };
      const res = await apiClient.getAuditTrail(filters);
      setData(res);
    } catch (err) {
      console.error('Failed to load audit trail:', err);
    } finally {
      setLoading(false);
    }
  }, [pageNumber, pageSize, searchTerm, timeRange, actionFilter, resourceFilter, severityFilter, actorFilter]);

  const loadOverviewData = useCallback(async () => {
    setOverviewLoading(true);
    try {
      const res = await apiClient.getAuditOverview();
      setOverview(res);
    } catch (err) {
      console.error('Failed to load audit overview:', err);
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverviewData();
  }, [loadOverviewData]);

  useEffect(() => {
    loadAuditData();
  }, [loadAuditData]);

  const handleResetFilters = () => {
    setSearchTerm('');
    setTimeRange('30d');
    setActionFilter('');
    setResourceFilter('');
    setSeverityFilter('');
    setActorFilter('');
    setPageNumber(1);
  };

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleExportCsv = () => {
    const items = data.items || [];
    const headers = [
      'EventID',
      'TimestampUtc',
      'ActorPrincipal',
      'ActorDisplayName',
      'ActorType',
      'Action',
      'Target',
      'Resource',
      'ResourceId',
      'Severity',
      'Source',
      'CorrelationId',
      'MetadataJson'
    ];

    const rows = items.map(e => [
      e.id,
      e.timestampUtc,
      e.actorPrincipalName,
      e.actorDisplayName || '',
      e.actorType || 'User',
      e.action,
      e.target || '',
      e.resource,
      e.resourceId,
      e.severity || 'Information',
      e.source || '',
      e.correlationId || '',
      `"${(e.metadataJson || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(',')].concat(rows.map(r => r.join(','))).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `enterprise_audit_log_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getActionBadgeClass = (action: string) => {
    if (action.includes('DELETED') || action.includes('REVOKED') || action.includes('FAILED')) {
      return 'badge-danger';
    }
    if (action.includes('OWNER') || action.includes('WARNING') || action.includes('UNMASK') || action.includes('TRANSCRIPT')) {
      return 'badge-warning';
    }
    if (action.includes('CREATED') || action.includes('PUBLISHED') || action.includes('ASSIGNED')) {
      return 'badge-published';
    }
    return 'badge-info';
  };

  const getSeverityBadgeClass = (severity?: string) => {
    switch (severity?.toLowerCase()) {
      case 'critical':
        return styles.severityBadgeCritical;
      case 'warning':
        return styles.severityBadgeWarning;
      default:
        return styles.severityBadgeInfo;
    }
  };

  const hasActiveFilters = Boolean(searchTerm || actionFilter || resourceFilter || severityFilter || actorFilter || timeRange !== '30d');

  const columns: ColumnDef<AuditEvent>[] = [
    {
      key: 'timestampUtc',
      header: 'Timestamp (UTC)',
      sortable: true,
      render: (e) => (
        <span style={{ fontSize: 'var(--font-size-xs)', fontFamily: 'monospace', color: 'var(--color-text-secondary)' }}>
          {new Date(e.timestampUtc).toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            timeZoneName: 'short'
          })}
        </span>
      ),
    },
    {
      key: 'actorPrincipalName',
      header: 'Actor',
      render: (e) => (
        <div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <strong style={{ color: 'var(--color-text-primary)', fontSize: 'var(--font-size-sm)' }}>
              {e.actorDisplayName || e.actorPrincipalName.split('@')[0]}
            </strong>
            <span className={styles.actorBadge}>{e.actorType || 'User'}</span>
          </div>
          <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>{e.actorPrincipalName}</div>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action Category',
      render: (e) => (
        <span className={`badge ${getActionBadgeClass(e.action)}`} style={{ fontWeight: 600 }}>
          {e.action}
        </span>
      ),
    },
    {
      key: 'target',
      header: 'Target / Scope',
      render: (e) => (
        <div>
          <span style={{ color: 'var(--color-text-primary)', fontSize: 'var(--font-size-sm)', fontWeight: 500 }}>
            {e.target || e.agentName || e.resource}
          </span>
          <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', fontFamily: 'monospace' }}>
            {e.resource}: {e.resourceId?.length > 18 ? `${e.resourceId.slice(0, 18)}...` : e.resourceId}
          </div>
        </div>
      ),
    },
    {
      key: 'severity',
      header: 'Severity',
      render: (e) => (
        <span className={`badge ${getSeverityBadgeClass(e.severity)}`} style={{ fontSize: '11px' }}>
          {e.severity || 'Information'}
        </span>
      ),
    },
    {
      key: 'source',
      header: 'Source',
      render: (e) => (
        <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
          {e.source || 'Application'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (e) => (
        <button
          type="button"
          className={styles.inspectBtn}
          onClick={(ev) => {
            ev.stopPropagation();
            setSelectedEvent(e);
          }}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <Icons.Search size={12} /> Inspect
        </button>
      ),
    },
  ];

  return (
    <div className={styles.container}>
      <PageHeader
        eyebrow="Security & Audit"
        title="Security & Governance Audit Trail"
        description="Authoritative, append-only record of all enterprise agent creations, sharing grants, ownership reassignments, RBAC permissions, and transcript forensic inspections. Records are cryptographically protected against tampering."
      >
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          onClick={() => {
            loadOverviewData();
            loadAuditData();
          }}
        >
          <Icons.Refresh size={13} /> Refresh
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          onClick={handleExportCsv}
        >
          <Icons.Download size={13} /> Export CSV
        </button>
      </PageHeader>

      {/* Overview KPI rail */}
      <div className="stat-grid stagger">
        <StatTile
          label="Total Logged Events"
          value={overviewLoading ? '…' : (overview?.totalEvents ?? data.totalCount).toLocaleString()}
          subtext="immutable records"
          icon={<Icons.Audit size={16} />}
          accent="var(--accent-blue)"
        />
        <StatTile
          label="Critical Events"
          value={overviewLoading ? '…' : (overview?.criticalEventsCount ?? 0).toLocaleString()}
          subtext="require review"
          icon={<Icons.AlertTriangle size={16} />}
          accent="var(--accent-rose)"
        />
        <StatTile
          label="Warning Events"
          value={overviewLoading ? '…' : (overview?.warningEventsCount ?? 0).toLocaleString()}
          subtext="governance signals"
          icon={<Icons.Shield size={16} />}
          accent="var(--accent-amber)"
        />
        <StatTile
          label="24h Volume"
          value={overviewLoading ? '…' : (overview?.events24hCount ?? 0).toLocaleString()}
          subtext="last 24 hours"
          icon={<Icons.Cpu size={16} />}
          accent="var(--accent-violet)"
        />
        <StatTile
          label="Unique Principals"
          value={overviewLoading ? '…' : (overview?.uniqueActorsCount ?? 0).toLocaleString()}
          subtext="active actors"
          icon={<Icons.Users size={16} />}
          accent="var(--accent-teal)"
        />
      </div>

      {/* Visual analytics */}
      <div className="grid grid-3">
        <section className="panel animate-in">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">
                <Icons.Shield size={16} /> Severity Distribution
              </h3>
              <p className="panel-subtitle">Ledger events grouped by severity</p>
            </div>
          </div>
          <div className="panel-body">
            <DonutChart
              segments={[
                { label: 'Critical', value: overview?.criticalEventsCount ?? 0, color: 'var(--accent-rose)' },
                { label: 'Warning', value: overview?.warningEventsCount ?? 0, color: 'var(--accent-amber)' },
                {
                  label: 'Information',
                  value: Math.max(
                    0,
                    (overview?.totalEvents ?? data.totalCount) -
                      (overview?.criticalEventsCount ?? 0) -
                      (overview?.warningEventsCount ?? 0)
                  ),
                  color: 'var(--accent-blue)',
                },
              ].filter((s) => s.value > 0)}
              centerValue={String(overview?.totalEvents ?? data.totalCount)}
              centerLabel="events"
              size={132}
            />
          </div>
        </section>

        <section className="panel animate-in">
          <div className="panel-header">
            <h3 className="panel-title">
              <Icons.Tool size={16} /> Top Action Categories
            </h3>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {(overview?.topActions ?? []).length === 0 ? (
              <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                No action data available.
              </span>
            ) : (
              (overview?.topActions ?? []).slice(0, 5).map((a, i) => (
                <HorizontalBarGauge
                  key={a.action}
                  label={a.action}
                  value={a.count}
                  maxValue={Math.max(...(overview?.topActions ?? []).map((x) => x.count), 1)}
                  displayValue={`${a.count}`}
                  color={ACCENTS[i % ACCENTS.length]}
                />
              ))
            )}
          </div>
        </section>

        <section className="panel animate-in">
          <div className="panel-header">
            <h3 className="panel-title">
              <Icons.Users size={16} /> Most Active Principals
            </h3>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {(overview?.topActors ?? []).length === 0 ? (
              <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                No actor data available.
              </span>
            ) : (
              (overview?.topActors ?? []).slice(0, 5).map((a, i) => (
                <HorizontalBarGauge
                  key={a.actorPrincipalName}
                  label={a.actorDisplayName || a.actorPrincipalName}
                  value={a.eventCount}
                  maxValue={Math.max(...(overview?.topActors ?? []).map((x) => x.eventCount), 1)}
                  displayValue={`${a.eventCount} events`}
                  color={ACCENTS[i % ACCENTS.length]}
                />
              ))
            )}
          </div>
        </section>
      </div>

      {/* Filter Toolbar */}
      <div className={styles.filterToolbar}>
        <div className={styles.filterRowMain}>
          {/* Free-text Search */}
          <div className={styles.searchInputWrapper}>
            <span className={styles.searchIcon}><Icons.Search size={14} /></span>
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Search by actor, action, target, or metadata payload..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPageNumber(1);
              }}
            />
          </div>

          {/* Time Range Filter */}
          <select
            className={styles.filterSelect}
            value={timeRange}
            onChange={(e) => {
              setTimeRange(e.target.value);
              setPageNumber(1);
            }}
          >
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="all">All Time</option>
          </select>

          {/* Action Filter */}
          <select
            className={styles.filterSelect}
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPageNumber(1);
            }}
          >
            <option value="">All Actions (16 Categories)</option>
            {CANONICAL_ACTIONS.map((action) => (
              <option key={action} value={action}>
                {action}
              </option>
            ))}
          </select>

          {/* Resource Filter */}
          <select
            className={styles.filterSelect}
            value={resourceFilter}
            onChange={(e) => {
              setResourceFilter(e.target.value);
              setPageNumber(1);
            }}
          >
            <option value="">All Resource Types</option>
            <option value="Agent">Agent</option>
            <option value="AgentShare">AgentShare</option>
            <option value="ConversationTranscript">ConversationTranscript</option>
            <option value="Role">Role</option>
            <option value="UserRole">UserRole</option>
            <option value="GroupRole">GroupRole</option>
            <option value="IdentitySession">IdentitySession</option>
            <option value="GovernancePolicy">GovernancePolicy</option>
          </select>

          {/* Severity Filter */}
          <select
            className={styles.filterSelect}
            value={severityFilter}
            onChange={(e) => {
              setSeverityFilter(e.target.value);
              setPageNumber(1);
            }}
          >
            <option value="">All Severities</option>
            <option value="Information">Information</option>
            <option value="Warning">Warning</option>
            <option value="Critical">Critical</option>
          </select>
        </div>

        {/* Secondary Filter Row (Actor, Reset) */}
        <div className={styles.filterRowSecondary}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>Actor Filter:</span>
            <input
              type="text"
              placeholder="e.g. sarah.connor, elena.rostova..."
              value={actorFilter}
              onChange={(e) => {
                setActorFilter(e.target.value);
                setPageNumber(1);
              }}
              style={{
                padding: '4px 8px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--color-border-default)',
                fontSize: 'var(--font-size-xs)',
                width: '200px'
              }}
            />
          </div>

          {hasActiveFilters && (
            <>
              <span className={styles.activeFilterBadge}>Active Filters Applied</span>
              <button type="button" className={styles.clearFilterBtn} onClick={handleResetFilters}>
                Reset all filters
              </button>
            </>
          )}
        </div>
      </div>

      {/* DataTable */}
      <DataTable<AuditEvent>
        columns={columns}
        data={data.items}
        keyExtractor={(e) => e.id}
        loading={loading}
        emptyMessage="No audit records match the selected filter criteria."
        emptyIcon={<Icons.Audit size={32} />}
        onRowClick={(item) => setSelectedEvent(item)}
      />

      {/* Pagination */}
      <Pagination
        pageNumber={data.pageNumber}
        pageSize={data.pageSize}
        totalCount={data.totalCount}
        totalPages={data.totalPages}
        hasPreviousPage={data.hasPreviousPage}
        hasNextPage={data.hasNextPage}
        onPageChange={(p) => setPageNumber(p)}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPageNumber(1);
        }}
      />

      {/* Event Detail Inspector Drawer */}
      {selectedEvent && (
        <div className={styles.modalOverlay} onClick={() => setSelectedEvent(null)}>
          <div className={styles.drawer} onClick={(e) => e.stopPropagation()}>
            {/* Drawer Header */}
            <div className={styles.drawerHeader}>
              <div className={styles.drawerTitleBlock}>
                <h3 className={styles.drawerTitle}>
                  <span>Forensic Event Inspector</span>
                  <span className={`badge ${getActionBadgeClass(selectedEvent.action)}`}>
                    {selectedEvent.action}
                  </span>
                  <span className={`badge ${getSeverityBadgeClass(selectedEvent.severity)}`}>
                    {selectedEvent.severity || 'Information'}
                  </span>
                </h3>
                <span className={styles.drawerSubtitle}>Event ID: {selectedEvent.id}</span>
              </div>
              <button
                type="button"
                className={styles.drawerCloseBtn}
                onClick={() => setSelectedEvent(null)}
                aria-label="Close Inspector"
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <Icons.Close size={16} />
              </button>
            </div>

            {/* Drawer Body */}
            <div className={styles.drawerBody}>
              {/* Actor Card */}
              <div className={styles.cardSection}>
                <div className={styles.sectionHeader}>
                  <span className={styles.sectionTitle} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Icons.User size={15} /> Security Principal (Actor)
                  </span>
                  <span className={styles.actorBadge}>{selectedEvent.actorType || 'User'}</span>
                </div>
                <div className={styles.attributeGrid}>
                  <span className={styles.attributeLabel}>Display Name:</span>
                  <span className={styles.attributeValue} style={{ fontWeight: 600 }}>
                    {selectedEvent.actorDisplayName || selectedEvent.actorPrincipalName.split('@')[0]}
                  </span>

                  <span className={styles.attributeLabel}>Principal Name:</span>
                  <span className={styles.attributeValueMono}>{selectedEvent.actorPrincipalName}</span>

                  <span className={styles.attributeLabel}>IP Address:</span>
                  <span className={styles.attributeValueMono}>{selectedEvent.actorIpAddress}</span>

                  {selectedEvent.actorUserId && (
                    <>
                      <span className={styles.attributeLabel}>User ID:</span>
                      <span className={styles.attributeValueMono}>{selectedEvent.actorUserId}</span>
                    </>
                  )}
                </div>
              </div>

              {/* Action & Scope Card */}
              <div className={styles.cardSection}>
                <div className={styles.sectionHeader}>
                  <span className={styles.sectionTitle} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Icons.Tool size={15} /> Operation & Target Scope
                  </span>
                </div>
                <div className={styles.attributeGrid}>
                  <span className={styles.attributeLabel}>Action:</span>
                  <span className={styles.attributeValue} style={{ fontWeight: 600 }}>
                    {selectedEvent.action}
                  </span>

                  {selectedEvent.agentName && (
                    <>
                      <span className={styles.attributeLabel}>Agent:</span>
                      <span className={styles.attributeValue} style={{ color: 'var(--color-primary-600, #2563eb)', fontWeight: 600 }}>
                        {selectedEvent.agentName}
                      </span>
                    </>
                  )}

                  <span className={styles.attributeLabel}>Target:</span>
                  <span className={styles.attributeValue} style={{ fontWeight: 500 }}>
                    {selectedEvent.target || selectedEvent.resourceId}
                  </span>

                  <span className={styles.attributeLabel}>Resource:</span>
                  <span className={styles.attributeValueMono}>
                    {selectedEvent.resource} ({selectedEvent.resourceId})
                  </span>

                  {selectedEvent.externalResourceId && (
                    <>
                      <span className={styles.attributeLabel}>External ID:</span>
                      <span className={styles.attributeValueMono}>{selectedEvent.externalResourceId}</span>
                    </>
                  )}
                </div>
              </div>

              {/* Forensic Provenance Card */}
              <div className={styles.cardSection}>
                <div className={styles.sectionHeader}>
                  <span className={styles.sectionTitle} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Icons.Info size={15} /> Forensic Provenance
                  </span>
                </div>
                <div className={styles.attributeGrid}>
                  <span className={styles.attributeLabel}>Timestamp (UTC):</span>
                  <span className={styles.attributeValue}>
                    {new Date(selectedEvent.timestampUtc).toLocaleString('en-US', {
                      dateStyle: 'full',
                      timeStyle: 'long'
                    })}
                  </span>

                  <span className={styles.attributeLabel}>Source System:</span>
                  <span className={styles.attributeValueMono}>{selectedEvent.source || 'AdminPortal'}</span>

                  <span className={styles.attributeLabel}>Correlation ID:</span>
                  <span className={styles.attributeValueMono}>
                    {selectedEvent.correlationId || 'N/A'}
                    {selectedEvent.correlationId && (
                      <button
                        type="button"
                        className={styles.copyButton}
                        onClick={() => handleCopy(selectedEvent.correlationId!, 'corr')}
                      >
                        {copiedField === 'corr' ? 'Copied' : 'Copy'}
                      </button>
                    )}
                  </span>
                </div>
              </div>

              {/* Parsed Metadata Table */}
              {selectedEvent.metadata && Object.keys(selectedEvent.metadata).length > 0 && (
                <div className={styles.cardSection}>
                  <div className={styles.sectionHeader}>
                    <span className={styles.sectionTitle} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Icons.Book size={15} /> Parsed Attributes
                    </span>
                  </div>
                  <table className={styles.metadataTable}>
                    <thead>
                      <tr>
                        <th>Attribute</th>
                        <th>Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(selectedEvent.metadata).map(([key, val]) => (
                        <tr key={key}>
                          <td style={{ fontWeight: 600, color: 'var(--color-text-secondary)', width: '35%' }}>
                            {key}
                          </td>
                          <td style={{ wordBreak: 'break-word', color: 'var(--color-text-primary)' }}>
                            {String(val)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Raw JSON Payload */}
              <div className={styles.cardSection}>
                <div className={styles.sectionHeader}>
                  <span className={styles.sectionTitle} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Icons.Database size={15} /> Raw Immutable Payload
                  </span>
                  <button
                    type="button"
                    className={styles.copyButton}
                    onClick={() => handleCopy(selectedEvent.metadataJson, 'json')}
                  >
                    {copiedField === 'json' ? 'Copied' : 'Copy JSON'}
                  </button>
                </div>
                <pre className={styles.rawPayload}>
                  {(() => {
                    try {
                      return JSON.stringify(JSON.parse(selectedEvent.metadataJson || '{}'), null, 2);
                    } catch {
                      return selectedEvent.metadataJson || '{}';
                    }
                  })()}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
