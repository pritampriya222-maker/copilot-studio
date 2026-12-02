'use client';

import React from 'react';
import { PageHeader } from '../../components/PageHeader';
import { StatTile } from '../../components/StatTile';
import { Icons } from '../../components/icons';
import { HorizontalBarGauge, DonutChart } from '../../components/TelemetryCharts';
import { mockUsers, mockEntraGroups, mockDepartments, mockAnalyticsOverview } from '../../lib/mock-data';

const ACCENTS = [
  'var(--accent-blue)',
  'var(--accent-violet)',
  'var(--accent-teal)',
  'var(--accent-amber)',
  'var(--accent-rose)',
];

export default function DirectoryPage() {
  const departmentAdoption = mockAnalyticsOverview.userAnalytics.departmentAdoption;
  const maxSessions = Math.max(...departmentAdoption.map((d) => d.sessionsCount), 1);
  const maxMembers = Math.max(...mockEntraGroups.map((g) => g.memberCount ?? 0), 1);

  const groupSegments = mockEntraGroups.map((g, i) => ({
    label: g.displayName,
    value: g.memberCount ?? 0,
    color: ACCENTS[i % ACCENTS.length],
  }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <PageHeader
        eyebrow="Directory"
        title="Microsoft Entra ID Directory & Groups"
        description="Synchronized organizational hierarchy, employee accounts, and security groups from Microsoft Graph API."
      >
        <span className="chip chip-active">
          <Icons.Refresh size={12} />
          Last synced 06:00 UTC
        </span>
      </PageHeader>

      {/* KPI rail */}
      <div className="stat-grid stagger">
        <StatTile
          label="Corporate Users"
          value="2,450"
          subtext="across 5 global departments"
          icon={<Icons.User size={16} />}
          accent="var(--accent-blue)"
        />
        <StatTile
          label="Entra Security Groups"
          value={mockEntraGroups.length}
          subtext="used for group sharing"
          icon={<Icons.Users size={16} />}
          accent="var(--accent-violet)"
        />
        <StatTile
          label="Organizational Units"
          value={mockDepartments.length}
          subtext="IT · FIN · HR · LEGAL · ENG"
          icon={<Icons.Database size={16} />}
          accent="var(--accent-teal)"
        />
        <StatTile
          label="Synced Directory Records"
          value={mockUsers.length}
          subtext="sample governance records"
          icon={<Icons.Book size={16} />}
          accent="var(--accent-amber)"
        />
      </div>

      {/* Visual analytics */}
      <div className="grid grid-2-1">
        <section className="panel animate-in">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">
                <Icons.Analytics size={16} /> Department Adoption
              </h3>
              <p className="panel-subtitle">Agent sessions consumed by business unit</p>
            </div>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {departmentAdoption.map((d, i) => (
              <HorizontalBarGauge
                key={d.department}
                label={d.department}
                sublabel={`${d.uniqueUsersCount} users`}
                value={d.sessionsCount}
                maxValue={maxSessions}
                displayValue={`${d.sessionsCount.toLocaleString()} sess · ${d.sharePercentage}%`}
                color={ACCENTS[i % ACCENTS.length]}
              />
            ))}
          </div>
        </section>

        <section className="panel animate-in">
          <div className="panel-header">
            <h3 className="panel-title">
              <Icons.Users size={16} /> Group Membership Share
            </h3>
          </div>
          <div className="panel-body">
            <DonutChart
              segments={groupSegments}
              centerValue={String(mockEntraGroups.length)}
              centerLabel="groups"
              size={132}
            />
          </div>
        </section>
      </div>

      {/* Groups cards */}
      <div className="grid grid-3 stagger">
        {mockEntraGroups.map((g, i) => (
          <div key={g.id} className="panel panel-hover" style={{ borderLeft: `3px solid ${ACCENTS[i % ACCENTS.length]}` }}>
            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              <div className="flex-between">
                <span className="stat-tile-label">{g.groupType} Group</span>
                <Icons.Users size={15} />
              </div>
              <div style={{ fontSize: 'var(--font-size-md)', fontWeight: 700 }}>{g.displayName}</div>
              <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                {(g.memberCount ?? 0).toLocaleString()} members · synced {new Date(g.lastSyncedAtUtc).toLocaleDateString()}
              </div>
              <div className="progress">
                <div
                  className="progress-fill"
                  style={{
                    width: `${Math.max(4, Math.round(((g.memberCount ?? 0) / maxMembers) * 100))}%`,
                    ['--tile-accent' as string]: ACCENTS[i % ACCENTS.length],
                  } as React.CSSProperties}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Users table */}
      <section className="panel animate-in">
        <div className="panel-header">
          <div>
            <h3 className="panel-title">Enterprise User Accounts</h3>
            <p className="panel-subtitle">Representative governance personas synchronized from Entra ID</p>
          </div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee Name</th>
                <th>User Principal Name (UPN)</th>
                <th>Department</th>
                <th>Job Title</th>
                <th>Entra Object ID</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {mockUsers.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                      <span
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: '50%',
                          background: 'var(--gradient-primary)',
                          color: '#fff',
                          fontSize: 11,
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {u.displayName.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                      </span>
                      <strong>{u.displayName}</strong>
                    </div>
                  </td>
                  <td>{u.userPrincipalName}</td>
                  <td>{u.department?.name}</td>
                  <td>{u.jobTitle}</td>
                  <td>
                    <code>{u.externalObjectId}</code>
                  </td>
                  <td>
                    <span className="badge badge-published">Enabled</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
