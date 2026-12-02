'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { DataTable, ColumnDef } from '../../components/DataTable';
import { Pagination } from '../../components/Pagination';
import { Modal } from '../../components/Modal';
import { PageHeader } from '../../components/PageHeader';
import { StatTile } from '../../components/StatTile';
import { Icons } from '../../components/icons';
import { HorizontalBarGauge, DonutChart } from '../../components/TelemetryCharts';
import { apiClient } from '../../lib/api-client';
import { User, PagedResult } from '../../types';
import { mockUsers, mockDepartments } from '../../lib/mock-data';

const ACCENTS = [
  'var(--accent-blue)',
  'var(--accent-violet)',
  'var(--accent-teal)',
  'var(--accent-amber)',
  'var(--accent-rose)',
];

function deriveRole(upn: string): string {
  if (upn.includes('sarah.connor')) return 'GlobalAdmin';
  if (upn.includes('david.miller')) return 'DepartmentLead';
  if (upn.includes('elena.rostova')) return 'ComplianceAuditor';
  return 'Employee';
}

export default function UsersPage() {
  const [data, setData] = useState<PagedResult<User>>({
    items: [],
    pageNumber: 1,
    pageSize: 10,
    totalCount: 0,
    totalPages: 1,
    hasPreviousPage: false,
    hasNextPage: false,
  });
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.getUsers(
        {
          pageNumber,
          pageSize,
          searchTerm: searchQuery.trim() || undefined,
        },
        selectedDept !== 'all' ? selectedDept : undefined
      );
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [pageNumber, pageSize, searchQuery, selectedDept]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const columns: ColumnDef<User>[] = [
    {
      key: 'displayName',
      header: 'Employee Name & Identity',
      render: (u) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{u.displayName}</div>
          <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>{u.email || u.userPrincipalName}</div>
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Department',
      render: (u) => (
        <span style={{ fontWeight: 500 }}>
          {u.department?.name || u.department?.code || 'Corporate'}
        </span>
      ),
    },
    {
      key: 'jobTitle',
      header: 'Job Title',
      render: (u) => <span>{u.jobTitle || 'Team Member'}</span>,
    },
    {
      key: 'role',
      header: 'Governance Role',
      render: (u) => {
        let role = 'Employee';
        let badgeClass = 'badge-draft';
        if (u.userPrincipalName.includes('sarah.connor')) {
          role = 'GlobalAdmin';
          badgeClass = 'badge-danger';
        } else if (u.userPrincipalName.includes('david.miller')) {
          role = 'DepartmentLead';
          badgeClass = 'badge-warning';
        } else if (u.userPrincipalName.includes('elena.rostova')) {
          role = 'ComplianceAuditor';
          badgeClass = 'badge-info';
        }
        return <span className={`badge ${badgeClass}`}>{role}</span>;
      },
    },
    {
      key: 'externalObjectId',
      header: 'Entra Object GUID',
      render: (u) => <code>{u.externalObjectId ? `${u.externalObjectId.slice(0, 14)}...` : '—'}</code>,
    },
    {
      key: 'status',
      header: 'Account Status',
      render: () => <span className="badge badge-published">Active (Entra)</span>,
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (u) => (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          style={{ padding: '2px 8px', fontSize: '12px' }}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedUser(u);
          }}
        >
          View Identity Profile
        </button>
      ),
    },
  ];

  // Visual governance summary derived from deterministic seed data
  const roleCounts = mockUsers.reduce<Record<string, number>>((acc, u) => {
    const role = deriveRole(u.userPrincipalName);
    acc[role] = (acc[role] || 0) + 1;
    return acc;
  }, {});

  const roleSegments = [
    { label: 'Global Admin', value: roleCounts.GlobalAdmin || 0, color: 'var(--accent-rose)' },
    { label: 'Department Lead', value: roleCounts.DepartmentLead || 0, color: 'var(--accent-amber)' },
    { label: 'Compliance Auditor', value: roleCounts.ComplianceAuditor || 0, color: 'var(--accent-violet)' },
    { label: 'Employee', value: roleCounts.Employee || 0, color: 'var(--accent-blue)' },
  ].filter((s) => s.value > 0);

  const departmentAdoption = mockDepartments.map((d) => ({
    code: d.code,
    name: d.name,
    total: mockUsers.filter((u) => u.departmentId === d.id).length,
  }));
  const maxDeptCount = Math.max(...departmentAdoption.map((d) => d.total), 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <PageHeader
        eyebrow="Directory"
        title="Enterprise Directory & People"
        description="Authoritative Microsoft Entra ID user accounts synchronized for agent ownership and RBAC assignment."
      >
        <span className="chip chip-active">
          <Icons.Refresh size={12} />
          Last synced 06:00 UTC
        </span>
      </PageHeader>

      {/* Identity KPI rail */}
      <div className="stat-grid stagger">
        <StatTile
          label="Corporate Accounts"
          value="2,450"
          subtext="synchronized from Entra ID"
          icon={<Icons.Users size={16} />}
          accent="var(--accent-blue)"
        />
        <StatTile
          label="Global Admins"
          value={roleCounts.GlobalAdmin || 0}
          subtext="full control plane access"
          icon={<Icons.Lock size={16} />}
          accent="var(--accent-rose)"
        />
        <StatTile
          label="Department Leads"
          value={roleCounts.DepartmentLead || 0}
          subtext="business unit oversight"
          icon={<Icons.Agent size={16} />}
          accent="var(--accent-amber)"
        />
        <StatTile
          label="Compliance Auditors"
          value={roleCounts.ComplianceAuditor || 0}
          subtext="audit & PII unmasking"
          icon={<Icons.Shield size={16} />}
          accent="var(--accent-violet)"
        />
      </div>

      {/* Visual identity analytics */}
      <div className="grid grid-2-1">
        <section className="panel animate-in">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">
                <Icons.Analytics size={16} /> Department Distribution
              </h3>
              <p className="panel-subtitle">Governance records sampled per business unit</p>
            </div>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {departmentAdoption.map((d, i) => (
              <HorizontalBarGauge
                key={d.code}
                label={d.name}
                sublabel={d.code}
                value={d.total}
                maxValue={maxDeptCount}
                displayValue={`${d.total} users`}
                color={ACCENTS[i % ACCENTS.length]}
              />
            ))}
          </div>
        </section>

        <section className="panel animate-in">
          <div className="panel-header">
            <h3 className="panel-title">
              <Icons.Shield size={16} /> Role Coverage
            </h3>
          </div>
          <div className="panel-body">
            <DonutChart
              segments={roleSegments}
              centerValue={String(mockUsers.length)}
              centerLabel="sample"
              size={132}
            />
          </div>
        </section>
      </div>

      {/* Filter Controls */}
      <div
        style={{
          display: 'flex',
          gap: 'var(--space-3)',
          alignItems: 'center',
          backgroundColor: 'var(--color-bg-surface)',
          padding: 'var(--space-3) var(--space-4)',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--color-border-subtle)',
        }}
      >
        <div style={{ flex: '1 1 240px', position: 'relative' }}>
          <input
            type="text"
            placeholder="Search by name, email, or UPN..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPageNumber(1);
            }}
            style={{
              width: '100%',
              padding: '8px 12px 8px 32px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border-default)',
              fontSize: 'var(--font-size-sm)',
              outline: 'none',
            }}
          />
          <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center' }}>
            <Icons.Search size={14} />
          </span>
        </div>

        <select
          value={selectedDept}
          onChange={(e) => {
            setSelectedDept(e.target.value);
            setPageNumber(1);
          }}
          style={{
            padding: '8px 12px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--color-border-default)',
            fontSize: 'var(--font-size-sm)',
            backgroundColor: 'var(--color-bg-surface)',
          }}
        >
          <option value="all">All Departments</option>
          <option value="IT">Information Technology</option>
          <option value="HR">Human Resources</option>
          <option value="FIN">Finance</option>
          <option value="LEGAL">Legal & Compliance</option>
          <option value="ENG">Engineering</option>
        </select>
      </div>

      {/* Data Table */}
      <DataTable<User>
        columns={columns}
        data={data.items}
        keyExtractor={(u) => u.id}
        loading={loading}
        onRowClick={(u) => setSelectedUser(u)}
        emptyMessage="No corporate users match the current filter criteria."
        emptyIcon={<Icons.User size={32} />}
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

      {/* User Detail Profile Modal */}
      {selectedUser && (
        <Modal
          isOpen={!!selectedUser}
          onClose={() => setSelectedUser(null)}
          title={`Identity Profile: ${selectedUser.displayName}`}
          subtitle="Microsoft Entra ID synchronized profile and platform privileges"
          footer={
            <button type="button" className="btn btn-secondary" onClick={() => setSelectedUser(null)}>
              Close
            </button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', fontSize: 'var(--font-size-sm)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
              <div>
                <span style={{ color: 'var(--color-text-muted)', fontSize: '11px', textTransform: 'uppercase' }}>UPN / Email</span>
                <div style={{ fontWeight: 600 }}>{selectedUser.userPrincipalName}</div>
              </div>
              <div>
                <span style={{ color: 'var(--color-text-muted)', fontSize: '11px', textTransform: 'uppercase' }}>Department</span>
                <div style={{ fontWeight: 600 }}>{selectedUser.department?.name || 'General Enterprise'}</div>
              </div>
              <div>
                <span style={{ color: 'var(--color-text-muted)', fontSize: '11px', textTransform: 'uppercase' }}>Job Title</span>
                <div>{selectedUser.jobTitle || 'Team Member'}</div>
              </div>
              <div>
                <span style={{ color: 'var(--color-text-muted)', fontSize: '11px', textTransform: 'uppercase' }}>Entra Object ID</span>
                <code>{selectedUser.externalObjectId}</code>
              </div>
            </div>

            <div style={{ padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--color-bg-subtle)' }}>
              <div style={{ fontWeight: 600, marginBottom: 'var(--space-1)' }}>Enterprise Access Governance:</div>
              <p style={{ margin: 0, fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
                This identity is authorized to author Copilot Studio agents in their department sandbox and access agents shared directly, via security groups, or organization-wide.
              </p>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
