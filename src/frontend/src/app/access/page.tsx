'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { PageHeader } from '../../components/PageHeader';
import { StatTile } from '../../components/StatTile';
import { StatusBadge } from '../../components/StatusBadge';
import { Icons } from '../../components/icons';
import { DonutChart, HorizontalBarGauge, RadialGauge } from '../../components/TelemetryCharts';
import { apiClient } from '../../lib/api-client';
import { Agent, AgentShare } from '../../types';
import { mockAgentShares } from '../../lib/mock-data';

const ACCENTS = [
  'var(--accent-blue)',
  'var(--accent-violet)',
  'var(--accent-teal)',
  'var(--accent-amber)',
  'var(--accent-rose)',
  'var(--accent-indigo)',
];

export default function AccessMatrixPage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [shares, setShares] = useState<AgentShare[]>([]);

  useEffect(() => {
    async function loadData() {
      const agentData = await apiClient.getAgents({ pageSize: 100 });
      setAgents(agentData.items || []);
      setShares(mockAgentShares);
    }
    loadData().catch(() => setAgents([]));
  }, []);

  const policyCounts = useMemo(() => {
    const counts = { OrganizationWide: 0, DepartmentWide: 0, SpecificUsersAndGroups: 0 } as Record<string, number>;
    agents.forEach((a) => {
      const key = a.sharingPolicy || 'SpecificUsersAndGroups';
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [agents]);

  const principalBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    shares.forEach((s) => {
      counts[s.principalType] = (counts[s.principalType] || 0) + 1;
    });
    const colorMap: Record<string, string> = {
      OrganizationWide: 'var(--accent-rose)',
      Department: 'var(--accent-amber)',
      EntraGroup: 'var(--accent-violet)',
      User: 'var(--accent-blue)',
    };
    return Object.entries(counts).map(([label, value]) => ({
      label,
      value,
      color: colorMap[label] || 'var(--accent-slate)',
    }));
  }, [shares]);

  const sharesPerAgent = useMemo(() => {
    const counts: Record<string, number> = {};
    shares.forEach((s) => {
      counts[s.agentId] = (counts[s.agentId] || 0) + 1;
    });
    const rows = Object.entries(counts)
      .map(([agentId, count]) => ({
        agent: agents.find((a) => a.id === agentId),
        agentId,
        count,
      }))
      .sort((a, b) => b.count - a.count);
    return rows;
  }, [shares, agents]);
  const maxPerAgent = Math.max(...sharesPerAgent.map((r) => r.count), 1);

  const exposurePct = agents.length
    ? Math.round((policyCounts.OrganizationWide / agents.length) * 100)
    : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <PageHeader
        eyebrow="Security & Audit"
        title="Enterprise Access & Sharing Matrix"
        description="Cross-cutting visibility into how agents are shared with Entra security groups, departments, and tenant-wide policies."
      >
        <Link href="/audit" className="btn btn-secondary btn-sm">
          Access Audit Trail →
        </Link>
      </PageHeader>

      {/* KPI rail */}
      <div className="stat-grid stagger">
        <StatTile
          label="Active Access Grants"
          value={shares.length}
          subtext="across the fleet"
          icon={<Icons.Shield size={16} />}
          accent="var(--accent-blue)"
        />
        <StatTile
          label="Organization-Wide Agents"
          value={policyCounts.OrganizationWide}
          subtext="visible to all employees"
          icon={<Icons.Users size={16} />}
          accent="var(--accent-rose)"
        />
        <StatTile
          label="Department-Scoped"
          value={policyCounts.DepartmentWide}
          subtext="scoped to business units"
          icon={<Icons.User size={16} />}
          accent="var(--accent-amber)"
        />
        <StatTile
          label="Restricted Access"
          value={policyCounts.SpecificUsersAndGroups}
          subtext="specific users & groups"
          icon={<Icons.Lock size={16} />}
          accent="var(--accent-violet)"
        />
      </div>

      {/* Visual analytics */}
      <div className="grid grid-3">
        <section className="panel animate-in">
          <div className="panel-header">
            <h3 className="panel-title">
              <Icons.Shield size={16} /> Tenant Exposure
            </h3>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-3)' }}>
            <RadialGauge
              value={exposurePct}
              displayValue={`${exposurePct}%`}
              label="org-wide agents"
              color={exposurePct > 30 ? 'var(--accent-rose)' : 'var(--accent-emerald)'}
              size={140}
            />
            <p className="muted" style={{ fontSize: 'var(--font-size-xs)', textAlign: 'center', margin: 0 }}>
              {policyCounts.OrganizationWide} of {agents.length} agents are published tenant-wide to all 2,450 employees.
            </p>
          </div>
        </section>

        <section className="panel animate-in">
          <div className="panel-header">
            <h3 className="panel-title">
              <Icons.Users size={16} /> Recipient Principals
            </h3>
          </div>
          <div className="panel-body">
            <DonutChart
              segments={principalBreakdown}
              centerValue={String(shares.length)}
              centerLabel="grants"
              size={132}
            />
          </div>
        </section>

        <section className="panel animate-in">
          <div className="panel-header">
            <h3 className="panel-title">
              <Icons.Agent size={16} /> Most-Shared Agents
            </h3>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {sharesPerAgent.length === 0 ? (
              <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                No active shares recorded.
              </span>
            ) : (
              sharesPerAgent.map((row, i) => (
                <HorizontalBarGauge
                  key={row.agentId}
                  label={row.agent?.displayName || 'Unknown agent'}
                  value={row.count}
                  maxValue={maxPerAgent}
                  displayValue={`${row.count} share${row.count > 1 ? 's' : ''}`}
                  color={ACCENTS[i % ACCENTS.length]}
                />
              ))
            )}
          </div>
        </section>
      </div>

      {/* Grants catalog */}
      <section className="panel animate-in">
        <div className="panel-header">
          <div>
            <h3 className="panel-title">Active Access Grants Catalog</h3>
            <p className="panel-subtitle">Every principal with access to a governed agent</p>
          </div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Target Agent</th>
                <th>Classification</th>
                <th>Recipient Principal</th>
                <th>Principal Type</th>
                <th>Permission</th>
                <th>Shared Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {shares.map((share) => {
                const agent = agents.find((a) => a.id === share.agentId);
                return (
                  <tr key={share.id}>
                    <td>
                      <strong>{agent?.displayName || 'Agent'}</strong>
                      <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                        Owner: {agent?.createdByUser?.displayName || '—'}
                      </div>
                    </td>
                    <td>
                      <StatusBadge status={agent?.dataClassification || 'Internal'} />
                    </td>
                    <td>
                      <strong>{share.principalDisplayName}</strong>
                    </td>
                    <td>
                      <span className="badge badge-draft">{share.principalType}</span>
                    </td>
                    <td>
                      <span style={{ fontWeight: 600 }}>{share.permissionLevel}</span>
                    </td>
                    <td>{new Date(share.sharedAtUtc).toLocaleDateString()}</td>
                    <td>
                      <Link
                        href={`/agents/${share.agentId}`}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '2px 8px' }}
                      >
                        Manage →
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
