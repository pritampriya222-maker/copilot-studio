'use client';

import React, { useState } from 'react';
import { DataTable, ColumnDef } from '../../components/DataTable';
import { Modal } from '../../components/Modal';
import { PageHeader } from '../../components/PageHeader';
import { StatTile } from '../../components/StatTile';
import { Icons } from '../../components/icons';
import { HorizontalBarGauge, DonutChart } from '../../components/TelemetryCharts';
import { mockEntraGroups, mockAgentShares } from '../../lib/mock-data';
import { EntraGroup } from '../../types';

const ACCENTS = [
  'var(--accent-blue)',
  'var(--accent-violet)',
  'var(--accent-teal)',
  'var(--accent-amber)',
  'var(--accent-rose)',
];

export default function GroupsPage() {
  const [selectedGroup, setSelectedGroup] = useState<EntraGroup | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredGroups = mockEntraGroups.filter((g) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      g.displayName.toLowerCase().includes(q) ||
      (g.mailNickname || '').toLowerCase().includes(q) ||
      (g.description || '').toLowerCase().includes(q)
    );
  });

  const columns: ColumnDef<EntraGroup>[] = [
    {
      key: 'displayName',
      header: 'Security Group Name',
      render: (g) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--color-primary)' }}>{g.displayName}</div>
          <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>{g.description || 'Enterprise security group'}</div>
        </div>
      ),
    },
    {
      key: 'mailNickname',
      header: 'Mail / Alias',
      render: (g) => <code>{g.mailNickname || '—'}</code>,
    },
    {
      key: 'memberCount',
      header: 'Members',
      align: 'right',
      render: (g) => <strong>{(g.memberCount || 0).toLocaleString()}</strong>,
    },
    {
      key: 'type',
      header: 'Group Type',
      render: () => <span className="badge badge-draft">Security Group (Entra)</span>,
    },
    {
      key: 'sharedAgents',
      header: 'Active Agent Shares',
      align: 'right',
      render: (g) => {
        const count = mockAgentShares.filter((s) => s.principalId === g.id && !s.revokedAtUtc).length;
        return <span style={{ fontWeight: 600 }}>{count}</span>;
      },
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (g) => (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          style={{ padding: '2px 8px', fontSize: '12px' }}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedGroup(g);
          }}
        >
          Inspect Group
        </button>
      ),
    },
  ];

  // Visual group governance summary
  const activeSharesForGroup = (groupId: string) =>
    mockAgentShares.filter((s) => s.principalId === groupId && !s.revokedAtUtc).length;

  const totalMembers = mockEntraGroups.reduce((sum, g) => sum + (g.memberCount ?? 0), 0);
  const totalActiveShares = mockEntraGroups.reduce((sum, g) => sum + activeSharesForGroup(g.id), 0);
  const maxMembers = Math.max(...mockEntraGroups.map((g) => g.memberCount ?? 0), 1);
  const largestGroup = [...mockEntraGroups].sort((a, b) => (b.memberCount ?? 0) - (a.memberCount ?? 0))[0];

  const shareSegments = mockEntraGroups
    .map((g, i) => ({ label: g.displayName, value: activeSharesForGroup(g.id), color: ACCENTS[i % ACCENTS.length] }))
    .filter((s) => s.value > 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <PageHeader
        eyebrow="Directory"
        title="Microsoft Entra Security Groups"
        description="Synchronized security groups utilized for role-based and agent sharing governance policies."
      >
        <span className="chip chip-active">
          <Icons.Refresh size={12} />
          Last synced 06:00 UTC
        </span>
      </PageHeader>

      {/* Group KPI rail */}
      <div className="stat-grid stagger">
        <StatTile
          label="Security Groups"
          value={mockEntraGroups.length}
          subtext="governed for sharing"
          icon={<Icons.Users size={16} />}
          accent="var(--accent-blue)"
        />
        <StatTile
          label="Total Members"
          value={totalMembers.toLocaleString()}
          subtext="across all groups"
          icon={<Icons.User size={16} />}
          accent="var(--accent-teal)"
        />
        <StatTile
          label="Active Agent Shares"
          value={totalActiveShares}
          subtext="group-scoped grants"
          icon={<Icons.Shield size={16} />}
          accent="var(--accent-amber)"
        />
        <StatTile
          label="Largest Group"
          value={largestGroup ? (largestGroup.memberCount ?? 0).toLocaleString() : 0}
          subtext={largestGroup?.displayName || '—'}
          icon={<Icons.Users size={16} />}
          accent="var(--accent-violet)"
        />
      </div>

      {/* Visual group analytics */}
      <div className="grid grid-2-1">
        <section className="panel animate-in">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">
                <Icons.Users size={16} /> Group Membership
              </h3>
              <p className="panel-subtitle">Employee headcount per security group</p>
            </div>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {mockEntraGroups.map((g, i) => (
              <HorizontalBarGauge
                key={g.id}
                label={g.displayName}
                sublabel={g.groupType}
                value={g.memberCount ?? 0}
                maxValue={maxMembers}
                displayValue={`${(g.memberCount ?? 0).toLocaleString()} members`}
                color={ACCENTS[i % ACCENTS.length]}
              />
            ))}
          </div>
        </section>

        <section className="panel animate-in">
          <div className="panel-header">
            <h3 className="panel-title">
              <Icons.Shield size={16} /> Agent Shares by Group
            </h3>
          </div>
          <div className="panel-body">
            {shareSegments.length > 0 ? (
              <DonutChart
                segments={shareSegments}
                centerValue={String(totalActiveShares)}
                centerLabel="grants"
                size={132}
              />
            ) : (
              <p className="muted" style={{ textAlign: 'center', fontSize: 'var(--font-size-sm)' }}>
                No active group-scoped agent shares.
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Search Input */}
      <div
        style={{
          display: 'flex',
          gap: 'var(--space-3)',
          backgroundColor: 'var(--color-bg-surface)',
          padding: 'var(--space-3) var(--space-4)',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--color-border-subtle)',
        }}
      >
        <div style={{ flex: 1, position: 'relative' }}>
          <input
            type="text"
            placeholder="Search security groups by name or alias..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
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
      </div>

      {/* DataTable */}
      <DataTable<EntraGroup>
        columns={columns}
        data={filteredGroups}
        keyExtractor={(g) => g.id}
        onRowClick={(g) => setSelectedGroup(g)}
        emptyMessage="No security groups found."
        emptyIcon={<Icons.Users size={32} />}
      />

      {/* Group Details Modal */}
      {selectedGroup && (
        <Modal
          isOpen={!!selectedGroup}
          onClose={() => setSelectedGroup(null)}
          title={`Security Group: ${selectedGroup.displayName}`}
          subtitle="Microsoft Entra ID group properties and active agent sharing assignments"
          footer={
            <button type="button" className="btn btn-secondary" onClick={() => setSelectedGroup(null)}>
              Close
            </button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', fontSize: 'var(--font-size-sm)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
              <div>
                <span style={{ color: 'var(--color-text-muted)', fontSize: '11px', textTransform: 'uppercase' }}>Mail Alias</span>
                <div style={{ fontWeight: 600 }}>{selectedGroup.mailNickname}</div>
              </div>
              <div>
                <span style={{ color: 'var(--color-text-muted)', fontSize: '11px', textTransform: 'uppercase' }}>Member Count</span>
                <div style={{ fontWeight: 600 }}>{selectedGroup.memberCount} employees</div>
              </div>
              <div>
                <span style={{ color: 'var(--color-text-muted)', fontSize: '11px', textTransform: 'uppercase' }}>Entra Object ID</span>
                <code>{selectedGroup.externalGroupId || selectedGroup.id}</code>
              </div>
              <div>
                <span style={{ color: 'var(--color-text-muted)', fontSize: '11px', textTransform: 'uppercase' }}>Description</span>
                <div>{selectedGroup.description || 'Enterprise Security Group'}</div>
              </div>
            </div>

            <div style={{ marginTop: 'var(--space-2)' }}>
              <div style={{ fontWeight: 600, marginBottom: 'var(--space-2)' }}>Agents Shared With This Group:</div>
              {(() => {
                const groupShares = mockAgentShares.filter((s) => s.principalId === selectedGroup.id && !s.revokedAtUtc);
                if (groupShares.length === 0) {
                  return <div style={{ color: 'var(--color-text-muted)' }}>No agents are currently shared with this group.</div>;
                }
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                    {groupShares.map((s) => (
                      <div
                        key={s.id}
                        style={{
                          padding: 'var(--space-2) var(--space-3)',
                          borderRadius: 'var(--radius-md)',
                          backgroundColor: 'var(--color-bg-subtle)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <div>
                          <strong>Agent ID: {s.agentId}</strong>
                          <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                            Permission: {s.permissionLevel} • Shared: {new Date(s.sharedAtUtc).toLocaleDateString()}
                          </div>
                        </div>
                        <span className="badge badge-published">Active Grant</span>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
