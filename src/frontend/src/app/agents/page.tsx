'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { StatusBadge } from '../../components/StatusBadge';
import { DataTable, ColumnDef } from '../../components/DataTable';
import { Pagination } from '../../components/Pagination';
import { PageHeader } from '../../components/PageHeader';
import { StatTile } from '../../components/StatTile';
import { DonutChart, RadialGauge, HorizontalBarGauge } from '../../components/TelemetryCharts';
import { apiClient, getActiveUser, getActivePlatformRole } from '../../lib/api-client';
import { Icons } from '../../components/icons';
import { Agent, PagedResult, EcosystemKpiSummary } from '../../types';
import { mockAgents } from '../../lib/mock-data';

export default function AgentsPage() {
  const [data, setData] = useState<PagedResult<Agent>>({
    items: [],
    pageNumber: 1,
    pageSize: 10,
    totalCount: 0,
    totalPages: 1,
    hasPreviousPage: false,
    hasNextPage: false,
  });
  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState<EcosystemKpiSummary | null>(null);

  // Filter & pagination state
  const [filterView, setFilterView] = useState<'all' | 'my' | 'shared'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedOwner, setSelectedOwner] = useState<string>('all');
  const [selectedDept, setSelectedDept] = useState<string>('all');
  const [selectedEnv, setSelectedEnv] = useState<string>('all');
  const [selectedHealth, setSelectedHealth] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('all'); // all, 7d, 30d, 90d

  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortBy, setSortBy] = useState('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const currentUser = getActiveUser();
  const currentRole = getActivePlatformRole();

  const loadAgents = useCallback(async () => {
    setLoading(true);
    try {
      // Calculate date filters
      let createdFrom: string | undefined = undefined;
      if (dateFilter === '7d') {
        createdFrom = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
      } else if (dateFilter === '30d') {
        createdFrom = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
      } else if (dateFilter === '90d') {
        createdFrom = new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString();
      }

      const paged = await apiClient.getAgents(
        {
          pageNumber,
          pageSize,
          sortBy,
          sortDirection,
          searchTerm: searchQuery.trim() || undefined,
        },
        {
          status: selectedStatus !== 'all' ? (selectedStatus as any) : undefined,
          ownerUserId: selectedOwner !== 'all' ? selectedOwner : undefined,
          departmentId: selectedDept !== 'all' ? selectedDept : undefined,
          health: selectedHealth !== 'all' ? selectedHealth : undefined,
          createdFrom,
        }
      );

      // In-memory filter for 'my' / 'shared' personas
      let items = paged.items || [];
      if (filterView === 'my') {
        items = items.filter(
          (a) => a.primaryOwnerId === currentUser.id || a.creatorId === currentUser.id
        );
      } else if (filterView === 'shared') {
        items = items.filter(
          (a) => a.primaryOwnerId !== currentUser.id && a.creatorId !== currentUser.id
        );
      }

      // Filter environment client-side if specified
      if (selectedEnv !== 'all') {
        items = items.filter((a) =>
          a.environmentName?.toLowerCase().includes(selectedEnv.toLowerCase())
        );
      }

      setData({
        ...paged,
        items,
        totalCount: (filterView !== 'all' || selectedEnv !== 'all') ? items.length : paged.totalCount,
        totalPages: (filterView !== 'all' || selectedEnv !== 'all') ? Math.max(1, Math.ceil(items.length / pageSize)) : paged.totalPages,
      });
    } finally {
      setLoading(false);
    }
  }, [
    pageNumber,
    pageSize,
    sortBy,
    sortDirection,
    searchQuery,
    selectedStatus,
    selectedOwner,
    selectedDept,
    selectedEnv,
    selectedHealth,
    dateFilter,
    filterView,
    currentUser.id,
  ]);

  useEffect(() => {
    loadAgents();

    apiClient.getEcosystemKpis().then(setKpis).catch(() => setKpis(null));

    const handlePersonaChange = () => loadAgents();
    window.addEventListener('user-persona-changed', handlePersonaChange);
    return () => window.removeEventListener('user-persona-changed', handlePersonaChange);
  }, [loadAgents]);

  const handleSort = (columnKey: string) => {
    if (sortBy === columnKey) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(columnKey);
      setSortDirection('asc');
    }
    setPageNumber(1);
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedStatus('all');
    setSelectedOwner('all');
    setSelectedDept('all');
    setSelectedEnv('all');
    setSelectedHealth('all');
    setDateFilter('all');
    setFilterView('all');
    setPageNumber(1);
  };

  const hasActiveFilters =
    searchQuery !== '' ||
    selectedStatus !== 'all' ||
    selectedOwner !== 'all' ||
    selectedDept !== 'all' ||
    selectedEnv !== 'all' ||
    selectedHealth !== 'all' ||
    dateFilter !== 'all' ||
    filterView !== 'all';

  // The 11 required columns
  const columns: ColumnDef<Agent>[] = [
    // 1. Name
    {
      key: 'name',
      header: 'Agent Name',
      sortable: true,
      width: '240px',
      render: (agent) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--color-primary)', fontSize: '13px' }}>
            {agent.displayName}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', display: 'flex', gap: '6px', alignItems: 'center', marginTop: 2 }}>
            <span style={{ backgroundColor: 'var(--color-bg-inset)', padding: '1px 5px', borderRadius: '4px', fontWeight: 500 }}>
              v{agent.externalVersion || '1.0'}
            </span>
            <span title={agent.externalIdentifier}>
              ID: {agent.externalIdentifier?.slice(0, 16)}...
            </span>
          </div>
        </div>
      ),
    },
    // 2. Status
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (agent) => <StatusBadge status={agent.publicationStatus} />,
    },
    // 3. Owner
    {
      key: 'owner',
      header: 'Owner',
      render: (agent) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>
            {agent.primaryOwnerName || 'Unassigned'}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
            {agent.primaryOwnerEmail || 'owner@contoso.com'}
          </div>
        </div>
      ),
    },
    // 4. Creator
    {
      key: 'creator',
      header: 'Creator',
      render: (agent) => (
        <div>
          <div style={{ fontWeight: 500, color: 'var(--color-text-secondary)' }}>
            {agent.creatorName || 'Enterprise Author'}
          </div>
          <div style={{ fontSize: '10px', color: 'var(--color-text-muted)' }}>
            Original Author
          </div>
        </div>
      ),
    },
    // 5. Department
    {
      key: 'department',
      header: 'Department',
      render: (agent) => (
        <span
          style={{
            padding: '3px 8px',
            borderRadius: '4px',
            fontSize: '11px',
            fontWeight: 600,
            backgroundColor: 'var(--color-bg-subtle)',
            border: '1px solid var(--color-border-subtle)',
            color: 'var(--color-text-secondary)',
          }}
        >
          {agent.departmentName || agent.departmentCode || 'General'}
        </span>
      ),
    },
    // 6. Environment
    {
      key: 'environment',
      header: 'Environment',
      render: (agent) => (
        <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
          {agent.environmentName || 'PowerPlatform Prod'}
        </span>
      ),
    },
    // 7. Created
    {
      key: 'created',
      header: 'Created',
      sortable: true,
      render: (agent) => (
        <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
          {agent.createdAtUtc ? new Date(agent.createdAtUtc).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'N/A'}
        </span>
      ),
    },
    // 8. Last modified
    {
      key: 'lastmodified',
      header: 'Last Modified',
      sortable: true,
      render: (agent) => (
        <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
          {agent.lastModifiedAtUtc ? new Date(agent.lastModifiedAtUtc).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'Recent'}
        </span>
      ),
    },
    // 9. Users
    {
      key: 'users',
      header: 'Users',
      align: 'right',
      render: (agent) => (
        <span style={{ fontWeight: 600, fontSize: '13px' }}>
          {(agent.activeUsersCount ?? 42).toLocaleString()}
        </span>
      ),
    },
    // 10. Usage
    {
      key: 'usage',
      header: 'Usage (24h)',
      align: 'right',
      render: (agent) => (
        <div>
          <div style={{ fontWeight: 600, fontSize: '13px' }}>
            {(agent.totalConversationsCount ?? 180).toLocaleString()} sess
          </div>
          <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
            {(agent.totalMessagesCount ?? 720).toLocaleString()} msgs
          </div>
        </div>
      ),
    },
    // 11. Health
    {
      key: 'health',
      header: 'Health',
      sortable: true,
      align: 'center',
      render: (agent) => {
        const health = agent.healthStatus || 'Healthy';
        const isHealthy = health === 'Healthy';
        const isDegraded = health === 'Degraded';
        const bg = isHealthy ? 'rgba(40, 167, 69, 0.12)' : isDegraded ? 'rgba(255, 193, 7, 0.15)' : 'rgba(220, 53, 69, 0.12)';
        const fg = isHealthy ? '#28a745' : isDegraded ? '#d39e00' : '#dc3545';
        const err = agent.errorRatePercentage ?? (isHealthy ? 0.8 : isDegraded ? 3.4 : 6.2);

        return (
          <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center' }}>
            <span
              style={{
                backgroundColor: bg,
                color: fg,
                padding: '2px 8px',
                borderRadius: '12px',
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.02em',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <span style={{ fontSize: '7px' }}>●</span> {health}
            </span>
            <span style={{ fontSize: '10px', color: 'var(--color-text-muted)', marginTop: 2 }}>
              {err}% err
            </span>
          </div>
        );
      },
    },
    // Action link
    {
      key: 'actions',
      header: 'Action',
      align: 'center',
      render: (agent) => (
        <Link
          href={`/agents/${agent.id}`}
          className="btn btn-secondary btn-sm"
          style={{ padding: '4px 10px', fontSize: '12px', whiteSpace: 'nowrap' }}
          onClick={(e) => e.stopPropagation()}
        >
          Inspect Hub →
        </Link>
      ),
    },
  ];

  // Visual fleet summary derived from deterministic seed data
  const lifecycleCounts = mockAgents.reduce(
    (acc, a) => {
      if (a.publicationStatus === 'Published') acc.published += 1;
      else if (a.publicationStatus === 'Draft') acc.draft += 1;
      else if (a.publicationStatus === 'Archived') acc.archived += 1;
      return acc;
    },
    { published: 0, draft: 0, archived: 0 }
  );

  const lifecycleSegments = [
    { label: 'Published', value: lifecycleCounts.published, color: 'var(--accent-emerald)' },
    { label: 'Draft', value: lifecycleCounts.draft, color: 'var(--accent-amber)' },
    { label: 'Archived', value: lifecycleCounts.archived, color: 'var(--accent-slate)' },
  ].filter((s) => s.value > 0);

  const topByUsage = [...mockAgents]
    .sort((a, b) => (b.totalConversations ?? 0) - (a.totalConversations ?? 0))
    .slice(0, 5);
  const maxUsage = Math.max(...topByUsage.map((a) => a.totalConversations ?? 0), 1);

  const avgErrorRate =
    mockAgents.reduce((sum, a) => sum + (a.errorRatePercentage ?? 0), 0) / (mockAgents.length || 1);
  const fleetHealth = Math.max(0, Math.round((1 - avgErrorRate / 100) * 1000) / 10);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <PageHeader
        eyebrow="Agent Governance"
        title="Enterprise Agent Catalog & Fleet"
        description="Centralized governance inventory across all Microsoft Copilot Studio agents deployed in the Contoso tenant."
      >
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          onClick={() => alert('Microsoft Copilot Studio remains authoritative for agent creation. Our platform synchronizes new agents automatically via Dataverse connector.')}
        >
          <Icons.ExternalLink size={13} />
          <span>Author in Copilot Studio</span>
        </button>
      </PageHeader>

      {/* Fleet summary ribbon */}
      <div className="stat-grid stagger">
        <StatTile
          label="Total Agents"
          value={(kpis?.totalAgents ?? data.totalCount).toLocaleString()}
          subtext="across governed environments"
          icon={<Icons.Agent size={16} />}
          accent="var(--accent-blue)"
        />
        <StatTile
          label="Published"
          value={(kpis?.publishedAgents ?? lifecycleCounts.published).toLocaleString()}
          subtext="live in production"
          icon={<Icons.Check size={16} />}
          accent="var(--accent-emerald)"
        />
        <StatTile
          label="Active Sessions (24h)"
          value={(kpis?.activeSessions24h ?? 0).toLocaleString()}
          subtext={`${(kpis?.uniqueUsers24h ?? 0).toLocaleString()} unique users`}
          icon={<Icons.Conversation size={16} />}
          accent="var(--accent-violet)"
        />
        <StatTile
          label="P95 Latency"
          value={`${(kpis?.p95LatencyMs ?? 0).toLocaleString()} ms`}
          subtext="ecosystem response time"
          icon={<Icons.Observability size={16} />}
          accent="var(--accent-teal)"
        />
        <StatTile
          label="Error Rate (24h)"
          value={`${(kpis?.errorRatePercentage ?? 0).toFixed(1)}%`}
          subtext="rolling failure ratio"
          icon={<Icons.AlertTriangle size={16} />}
          accent="var(--accent-amber)"
        />
        <StatTile
          label="Active Shares"
          value={(kpis?.activeSharesCount ?? 0).toLocaleString()}
          subtext="direct + group grants"
          icon={<Icons.Shield size={16} />}
          accent="var(--accent-rose)"
        />
      </div>

      {/* Visual fleet analytics */}
      <div className="grid grid-3">
        <section className="panel animate-in">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">
                <Icons.Agent size={16} /> Lifecycle Distribution
              </h3>
              <p className="panel-subtitle">Publication status across the fleet</p>
            </div>
          </div>
          <div className="panel-body">
            <DonutChart
              segments={lifecycleSegments}
              centerValue={String(mockAgents.length)}
              centerLabel="agents"
              size={132}
            />
          </div>
        </section>

        <section className="panel animate-in">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">
                <Icons.Observability size={16} /> Average Fleet Health
              </h3>
              <p className="panel-subtitle">Inverse of mean error rate</p>
            </div>
          </div>
          <div className="panel-body" style={{ display: 'flex', justifyContent: 'center' }}>
            <RadialGauge
              value={fleetHealth}
              max={100}
              displayValue={`${fleetHealth}%`}
              label="availability"
              color="var(--accent-emerald)"
            />
          </div>
        </section>

        <section className="panel animate-in">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">
                <Icons.Conversation size={16} /> Top Agents by Usage
              </h3>
              <p className="panel-subtitle">Cumulative sessions per agent</p>
            </div>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            {topByUsage.map((a, i) => (
              <HorizontalBarGauge
                key={a.id}
                label={a.displayName}
                value={a.totalConversations ?? 0}
                maxValue={maxUsage}
                displayValue={`${(a.totalConversations ?? 0).toLocaleString()} sess`}
                color={['var(--accent-blue)', 'var(--accent-violet)', 'var(--accent-teal)', 'var(--accent-amber)', 'var(--accent-rose)'][i % 5]}
              />
            ))}
          </div>
        </section>
      </div>

      {/* Persona View Tabs */}
      <div style={{ display: 'flex', gap: 'var(--space-2)', borderBottom: '1px solid var(--color-border-subtle)', paddingBottom: 2 }}>
        {[
          { id: 'all', label: 'All Fleet Agents' },
          { id: 'my', label: 'Created / Owned by Me' },
          { id: 'shared', label: 'Shared with Me' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setFilterView(tab.id as any);
              setPageNumber(1);
            }}
            style={{
              padding: '8px 16px',
              fontSize: 'var(--font-size-sm)',
              fontWeight: filterView === tab.id ? 600 : 500,
              color: filterView === tab.id ? 'var(--color-primary)' : 'var(--color-text-secondary)',
              borderBottom: filterView === tab.id ? '2px solid var(--color-primary)' : '2px solid transparent',
              background: 'transparent',
              borderTop: 'none',
              borderLeft: 'none',
              borderRight: 'none',
              cursor: 'pointer',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Multi-Faceted Filters Toolbar */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-3)',
          backgroundColor: 'var(--color-bg-surface)',
          padding: 'var(--space-4)',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--color-border-subtle)',
        }}
      >
        {/* Search Bar + Quick Actions */}
        <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ flex: '1 1 260px', position: 'relative' }}>
            <input
              type="text"
              placeholder="Search by agent name, description, owner, creator, or bot ID..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPageNumber(1);
              }}
              style={{
                width: '100%',
                padding: '9px 12px 9px 34px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border-default)',
                fontSize: 'var(--font-size-sm)',
                outline: 'none',
              }}
            />
            <span
              style={{
                position: 'absolute',
                left: 11,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--color-text-muted)',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              <Icons.Search size={14} />
            </span>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={clearAllFilters}
              style={{ fontSize: '12px', padding: '6px 12px' }}
            >
              Reset Filters
            </button>
          )}
        </div>

        {/* Filter Selects Grid */}
        <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', alignItems: 'center' }}>
          {/* Status Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-muted)' }}>Status:</label>
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setPageNumber(1);
              }}
              style={{
                padding: '6px 10px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border-default)',
                fontSize: 'var(--font-size-xs)',
                backgroundColor: 'var(--color-bg-surface)',
              }}
            >
              <option value="all">All Lifecycle States</option>
              <option value="Published">Published</option>
              <option value="Draft">Draft</option>
              <option value="Archived">Archived</option>
            </select>
          </div>

          {/* Department Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-muted)' }}>Department:</label>
            <select
              value={selectedDept}
              onChange={(e) => {
                setSelectedDept(e.target.value);
                setPageNumber(1);
              }}
              style={{
                padding: '6px 10px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border-default)',
                fontSize: 'var(--font-size-xs)',
                backgroundColor: 'var(--color-bg-surface)',
              }}
            >
              <option value="all">All Departments</option>
              <option value="d1000000-0000-0000-0000-000000000001">Information Technology (IT)</option>
              <option value="d1000000-0000-0000-0000-000000000002">Human Resources (HR)</option>
              <option value="d1000000-0000-0000-0000-000000000003">Finance (FIN)</option>
              <option value="d1000000-0000-0000-0000-000000000004">Legal & Compliance (LEGAL)</option>
              <option value="d1000000-0000-0000-0000-000000000005">Engineering (ENG)</option>
            </select>
          </div>

          {/* Environment Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-muted)' }}>Environment:</label>
            <select
              value={selectedEnv}
              onChange={(e) => {
                setSelectedEnv(e.target.value);
                setPageNumber(1);
              }}
              style={{
                padding: '6px 10px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border-default)',
                fontSize: 'var(--font-size-xs)',
                backgroundColor: 'var(--color-bg-surface)',
              }}
            >
              <option value="all">All Environments</option>
              <option value="Prod">Production</option>
              <option value="Dev">Sandbox / Dev</option>
              <option value="Default">Default Environment</option>
            </select>
          </div>

          {/* Health Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-muted)' }}>Health:</label>
            <select
              value={selectedHealth}
              onChange={(e) => {
                setSelectedHealth(e.target.value);
                setPageNumber(1);
              }}
              style={{
                padding: '6px 10px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border-default)',
                fontSize: 'var(--font-size-xs)',
                backgroundColor: 'var(--color-bg-surface)',
              }}
            >
              <option value="all">All Health States</option>
              <option value="Healthy">Healthy (≤ 2% err)</option>
              <option value="Degraded">Degraded (2-5% err)</option>
              <option value="Critical">Critical (&gt; 5% err)</option>
            </select>
          </div>

          {/* Date Created Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-muted)' }}>Created:</label>
            <select
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPageNumber(1);
              }}
              style={{
                padding: '6px 10px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border-default)',
                fontSize: 'var(--font-size-xs)',
                backgroundColor: 'var(--color-bg-surface)',
              }}
            >
              <option value="all">All Time</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
            </select>
          </div>
        </div>
      </div>

      {/* Enterprise DataTable displaying all 11 Columns */}
      <DataTable<Agent>
        columns={columns}
        data={data.items}
        keyExtractor={(agent) => agent.id}
        loading={loading}
        sortColumn={sortBy}
        sortDirection={sortDirection}
        onSort={handleSort}
        onRowClick={(agent) => {
          window.location.href = `/agents/${agent.id}`;
        }}
        emptyMessage="No agents match the specified search query and filters."
        emptyIcon={<Icons.Agent size={32} />}
      />

      {/* Pagination Bar */}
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
    </div>
  );
}
