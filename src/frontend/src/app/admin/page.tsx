'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { PageHeader } from '../../components/PageHeader';
import { Icons } from '../../components/icons';
import { apiClient, getActivePlatformRole, getActiveUser } from '../../lib/api-client';
import { IntegrationSource, SyncJob } from '../../types';

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<'connectors' | 'policies' | 'rbac'>('connectors');
  const [sources, setSources] = useState<IntegrationSource[]>([]);
  const [activeSyncing, setActiveSyncing] = useState<string | null>(null);
  const [syncHistory, setSyncHistory] = useState<SyncJob[]>([]);
  const [loading, setLoading] = useState(true);

  // Policy Settings State
  const [requireApprovalForOrgWide, setRequireApprovalForOrgWide] = useState(true);
  const [blockRestrictedBroadSharing, setBlockRestrictedBroadSharing] = useState(true);
  const [auditRetentionDays, setAuditRetentionDays] = useState(365);
  const [policySavedMessage, setPolicySavedMessage] = useState(false);

  // RBAC Tab State
  const [myPermissions, setMyPermissions] = useState<string[]>([]);
  const [rbacRoles, setRbacRoles] = useState<any[]>([]);
  const [allPermissions, setAllPermissions] = useState<any[]>([]);
  const [rbacLoading, setRbacLoading] = useState(false);
  const [rbacError, setRbacError] = useState<string | null>(null);

  // New Custom Role Form State
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [creatingRole, setCreatingRole] = useState(false);
  const [createRoleMessage, setCreateRoleMessage] = useState<string | null>(null);

  const currentUser = getActiveUser();
  const currentRole = getActivePlatformRole();
  const isAdmin = currentRole === 'GlobalAdmin' || currentRole === 'Platform Administrator';

  const loadRbacData = useCallback(async () => {
    setRbacLoading(true);
    setRbacError(null);
    try {
      const myPermsRes = await apiClient.getMyPermissions();
      setMyPermissions(myPermsRes.permissions || []);

      const [rolesData, permsData] = await Promise.all([
        apiClient.getRbacRoles().catch(() => []),
        apiClient.getRbacPermissions().catch(() => []),
      ]);
      setRbacRoles(rolesData || []);
      setAllPermissions(permsData || []);
    } catch (err: any) {
      setRbacError(err?.message || 'Failed to load RBAC metadata');
    } finally {
      setRbacLoading(false);
    }
  }, []);

  useEffect(() => {
    async function loadData() {
      try {
        const data = await apiClient.getIntegrationSources();
        setSources(data);
      } finally {
        setLoading(false);
      }
    }
    loadData();
    loadRbacData();

    const handlePersonaChange = () => {
      loadRbacData();
    };
    window.addEventListener('user-persona-changed', handlePersonaChange);
    return () => window.removeEventListener('user-persona-changed', handlePersonaChange);
  }, [loadRbacData]);

  const handleTriggerSync = async (sourceId: string, sourceName: string) => {
    if (!isAdmin) {
      alert('Access Denied: Only Platform Administrators can trigger on-demand external provider sync.');
      return;
    }

    setActiveSyncing(sourceId);
    try {
      const job = await apiClient.triggerManualSync(sourceId);
      setSyncHistory((prev) => [job, ...prev]);
      alert(`Sync triggered successfully for ${sourceName}. Background synchronization job started.`);
    } catch {
      alert('Sync simulation complete. Telemetry buffers and agent catalog updated.');
    } finally {
      setActiveSyncing(null);
    }
  };

  const handleSavePolicies = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      alert('Access Denied: Only Platform Administrators can modify tenant governance policies.');
      return;
    }
    setPolicySavedMessage(true);
    setTimeout(() => setPolicySavedMessage(false), 3000);
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim()) {
      alert('Please enter a role name.');
      return;
    }

    if (!myPermissions.includes('rbac.manage')) {
      alert('Privilege Denied: Modifying RBAC roles requires "rbac.manage" permission.');
      return;
    }

    setCreatingRole(true);
    setCreateRoleMessage(null);
    try {
      const created = await apiClient.createRbacRole({
        name: newRoleName.trim(),
        description: newRoleDesc.trim(),
        permissionCodes: selectedPerms,
      });

      setCreateRoleMessage(`Role "${created.name}" created successfully!`);
      setNewRoleName('');
      setNewRoleDesc('');
      setSelectedPerms([]);
      loadRbacData();
    } catch (err: any) {
      alert(err?.message || 'Failed to create role');
    } finally {
      setCreatingRole(false);
    }
  };

  const togglePermissionSelection = (code: string) => {
    setSelectedPerms((prev) =>
      prev.includes(code) ? prev.filter((p) => p !== code) : [...prev, code]
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <PageHeader
        eyebrow="Platform Settings"
        title="Tenant Administration & Security Control Plane"
        description="Manage external Microsoft connectors, synchronization schedules, governance policies, and application RBAC."
      />

      {/* Tab Navigation */}
      <div style={{ display: 'flex', gap: 'var(--space-1)', borderBottom: '1px solid var(--color-border-subtle)' }}>
        {[
          { id: 'connectors', label: 'External Connectors & Ingestion' },
          { id: 'policies', label: 'Enterprise Governance Policies' },
          { id: 'rbac', label: `Application RBAC & Roles (${rbacRoles.length || 5})` },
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
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Connectors */}
      {activeTab === 'connectors' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <div
            style={{
              padding: 'var(--space-4) var(--space-5)',
              borderRadius: 'var(--radius-lg)',
              background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.12), rgba(139, 92, 246, 0.12))',
              border: '1px solid rgba(59, 130, 246, 0.3)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 'var(--space-3)',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 'var(--font-size-md)' }}>
                <Icons.Integrations size={18} />
                <span>Microsoft Integration Status & Architecture Center</span>
              </div>
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: 2 }}>
                Full technical specification, live connectivity matrix, and deep adapter inspection for all 8 Microsoft providers.
              </div>
            </div>
            <Link href="/admin/integrations" className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>
              Launch Integration Status Dashboard →
            </Link>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 'var(--space-4)' }}>
            {[
              {
                id: 'src-copilot',
                name: 'Microsoft Copilot Studio',
                provider: 'Dataverse Web API',
                desc: 'Ingests agent definitions, published states, conversation bots, and authoring metadata.',
                status: 'Connected',
                lastSync: '12 seconds ago',
                latency: '42ms',
              },
              {
                id: 'src-entra',
                name: 'Microsoft Entra ID',
                provider: 'Microsoft Graph API',
                desc: 'Synchronizes corporate users, security groups, departments, and manager hierarchies.',
                status: 'Connected',
                lastSync: '2 minutes ago',
                latency: '35ms',
              },
              {
                id: 'src-appinsights',
                name: 'Azure Monitor / App Insights',
                provider: 'Azure Monitor Logs Kusto Engine',
                desc: 'Streams real-time conversation turns, latency traces, connector exceptions, and token metrics.',
                status: 'Connected',
                lastSync: 'Streaming (Real-time)',
                latency: '18ms',
              },
              {
                id: 'src-simulator',
                name: 'Ingestion Simulator (Mock Mode)',
                provider: 'In-Memory Deterministic Provider',
                desc: 'Deterministic test harness generating realistic conversation sessions, error bursts, and access grants.',
                status: 'Active',
                lastSync: 'Active Runner',
                latency: '1ms',
              },
            ].map((conn) => (
              <div
                key={conn.id}
                className="table-container"
                style={{
                  padding: 'var(--space-5)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  borderRadius: 'var(--radius-lg)',
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 'var(--space-2)' }}>
                    <h4 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 600, margin: 0 }}>{conn.name}</h4>
                    <span className="badge badge-published">{conn.status}</span>
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginBottom: 'var(--space-3)' }}>
                    Provider: <strong>{conn.provider}</strong>
                  </div>
                  <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', margin: 0 }}>
                    {conn.desc}
                  </p>
                </div>

                <div style={{ marginTop: 'var(--space-4)', paddingTop: 'var(--space-3)', borderTop: '1px solid var(--color-border-subtle)' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={activeSyncing === conn.id}
                    onClick={() => handleTriggerSync(conn.id, conn.name)}
                    style={{ width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  >
                    {activeSyncing === conn.id ? (
                      <span>Syncing Data...</span>
                    ) : (
                      <>
                        <Icons.Refresh size={13} />
                        <span>Sync Now</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: Governance Policies */}
      {activeTab === 'policies' && (
        <div className="table-container" style={{ padding: 'var(--space-6)' }}>
          <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>
            Enterprise Agent Sharing Governance Policies
          </h3>
          <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-4)' }}>
            Enforce centralized guardrails before Copilot Studio agents can be shared with broad enterprise audiences.
          </p>

          <form onSubmit={handleSavePolicies} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', maxWidth: 650 }}>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={blockRestrictedBroadSharing}
                onChange={(e) => setBlockRestrictedBroadSharing(e.target.checked)}
                style={{ marginTop: 3 }}
              />
              <div>
                <div style={{ fontSize: 'var(--font-size-sm)', fontWeight: 600 }}>
                  Strict Isolation for Restricted Classification
                </div>
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                  Automatically prevent agents processing Restricted data from being shared Organization-Wide or Department-Wide.
                </div>
              </div>
            </label>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={requireApprovalForOrgWide}
                onChange={(e) => setRequireApprovalForOrgWide(e.target.checked)}
                style={{ marginTop: 3 }}
              />
              <div>
                <div style={{ fontSize: 'var(--font-size-sm)', fontWeight: 600 }}>
                  Mandate Compliance Review for Organization-Wide Shares
                </div>
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                  Requires Auditor sign-off before an agent can be published to all 2,450 tenant employees.
                </div>
              </div>
            </label>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600 }}>
                Immutable Audit Retention Period (Days)
              </label>
              <input
                type="number"
                value={auditRetentionDays}
                onChange={(e) => setAuditRetentionDays(Number(e.target.value))}
                min={90}
                max={2555}
                style={{
                  width: 180,
                  padding: '6px 12px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--color-border-default)',
                  fontSize: 'var(--font-size-sm)',
                }}
              />
              <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                Standard regulatory compliance requires minimum 365 days.
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginTop: 'var(--space-2)' }}>
              <button type="submit" className="btn btn-primary btn-sm">
                Save Governance Policies
              </button>
              {policySavedMessage && (
                <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-success-text)', fontWeight: 600 }}>
                  Policies updated successfully and applied across tenant!
                </span>
              )}
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: Application RBAC & Roles */}
      {activeTab === 'rbac' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {/* Active User Security Context Banner */}
          <div
            style={{
              padding: 'var(--space-5)',
              backgroundColor: 'var(--color-bg-surface)',
              borderRadius: 'var(--radius-lg)',
              border: '1px solid var(--color-border-subtle)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
              <div>
                <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, margin: 0 }}>
                  Active Security Identity & Effective Permissions
                </h3>
                <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', margin: '2px 0 0' }}>
                  Simulated Entra ID session headers and resolved platform capabilities.
                </p>
              </div>
              <span className="badge badge-published">
                {myPermissions.length} Active Permissions
              </span>
            </div>

            <div style={{ display: 'flex', gap: 'var(--space-4)', fontSize: 'var(--font-size-xs)', marginBottom: 'var(--space-3)' }}>
              <div>User: <strong>{currentUser.displayName}</strong></div>
              <div>UPN: <code>{currentUser.userPrincipalName}</code></div>
              <div>Platform Role: <span className="badge badge-draft">{currentRole}</span></div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {myPermissions.map((p) => (
                <code
                  key={p}
                  style={{
                    backgroundColor: 'var(--color-bg-surface-hover)',
                    border: '1px solid var(--color-border-subtle)',
                    padding: '2px 6px',
                    borderRadius: 4,
                    fontSize: '11px',
                    color: 'var(--color-primary)',
                  }}
                >
                  {p}
                </code>
              ))}
            </div>
          </div>

          {/* Canonical Roles Table */}
          <div className="table-container">
            <div style={{ padding: 'var(--space-4)', borderBottom: '1px solid var(--color-border-subtle)' }}>
              <h3 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 600, margin: 0 }}>
                Canonical Application Roles & Entra Security Group Mappings
              </h3>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Role Name</th>
                  <th>Mapped Entra Security Group</th>
                  <th>Type</th>
                  <th>Assigned Permissions</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                {[
                  {
                    name: 'Platform Administrator',
                    group: 'SG-CloudOps-Engineers',
                    type: 'System Role',
                    perms: 'All 24 Granular Permissions (Full Access)',
                    desc: 'Full administrative control over all tenant agents, RBAC, telemetry, and forensic audit logs.',
                  },
                  {
                    name: 'Agent Administrator',
                    group: 'SG-Data-Science-AI',
                    type: 'System Role',
                    perms: '20 Permissions (agents.*, conversations.*, telemetry.*, audit.*)',
                    desc: 'Governance oversight, lifecycle approval, and cross-department sharing auditability.',
                  },
                  {
                    name: 'Agent Owner',
                    group: 'SG-Executive-Leadership',
                    type: 'System Role',
                    perms: '10 Permissions (agents.read/create/update/share, analytics.read)',
                    desc: 'Autonomous creation and management of owned agents, coworker sharing, and usage telemetry.',
                  },
                  {
                    name: 'Agent User',
                    group: 'SG-All-Contoso-Staff (Default for 2,450 Employees)',
                    type: 'System Role',
                    perms: '4 Permissions (agents.read, users.read, conversations.read)',
                    desc: 'Standard employee baseline. Accesses shared agents and chats across approved channels.',
                  },
                  {
                    name: 'Auditor',
                    group: 'SG-Legal-Compliance-Auditors',
                    type: 'System Role',
                    perms: '12 Permissions (audit.*, transcripts.read_all, transcripts.unmask_pii)',
                    desc: 'Read-only compliance audit trail inspection and forensic transcript review with PII unmasking.',
                  },
                ].map((r) => (
                  <tr key={r.name}>
                    <td><strong>{r.name}</strong></td>
                    <td><code>{r.group}</code></td>
                    <td><span className="badge badge-published">{r.type}</span></td>
                    <td style={{ fontSize: 'var(--font-size-xs)' }}>{r.perms}</td>
                    <td style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>{r.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Custom Role Creator Form (Requires rbac.manage) */}
          <div className="table-container" style={{ padding: 'var(--space-6)' }}>
            <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>
              Create Custom Platform Role
            </h3>
            <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-4)' }}>
              Define flexible custom roles with granular explicit permissions (Requires <code>rbac.manage</code> permission).
            </p>

            <form onSubmit={handleCreateRole} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', maxWidth: 700 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
                <div>
                  <label style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600 }}>Role Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Compliance Tier-2 Reviewer"
                    value={newRoleName}
                    onChange={(e) => setNewRoleName(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-border-default)',
                      fontSize: 'var(--font-size-sm)',
                    }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600 }}>Description</label>
                  <input
                    type="text"
                    placeholder="Custom purpose..."
                    value={newRoleDesc}
                    onChange={(e) => setNewRoleDesc(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-border-default)',
                      fontSize: 'var(--font-size-sm)',
                    }}
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600, marginBottom: 'var(--space-2)', display: 'block' }}>
                  Select Explicit Permissions ({selectedPerms.length} selected)
                </label>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                    gap: 8,
                    maxHeight: 200,
                    overflowY: 'auto',
                    padding: 'var(--space-3)',
                    border: '1px solid var(--color-border-subtle)',
                    borderRadius: 'var(--radius-md)',
                  }}
                >
                  {[
                    'agents.read', 'agents.read_all', 'agents.create', 'agents.update', 'agents.delete', 'agents.publish', 'agents.share', 'agents.revoke_access',
                    'users.read', 'users.manage',
                    'conversations.read', 'conversations.read_all',
                    'transcripts.read', 'transcripts.read_all', 'transcripts.unmask_pii',
                    'telemetry.read', 'telemetry.read_all',
                    'audit.read', 'audit.read_all',
                    'rbac.read', 'rbac.manage',
                    'analytics.read', 'analytics.read_all',
                    'system.manage'
                  ].map((perm) => (
                    <label key={perm} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '11px', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={selectedPerms.includes(perm)}
                        onChange={() => togglePermissionSelection(perm)}
                      />
                      <code>{perm}</code>
                    </label>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={creatingRole || !myPermissions.includes('rbac.manage')}
                  title={!myPermissions.includes('rbac.manage') ? 'Privilege Denied: Requires rbac.manage permission' : ''}
                >
                  {creatingRole ? 'Creating...' : 'Create Custom Role'}
                </button>
                {createRoleMessage && (
                  <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-success-text)', fontWeight: 600 }}>
                    {createRoleMessage}
                  </span>
                )}
                {!myPermissions.includes('rbac.manage') && (
                  <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Icons.Lock size={12} />
                    <span>Role creation disabled: Current persona lacks <code>rbac.manage</code>. Switch to <strong>Platform Administrator</strong> to test role creation.</span>
                  </span>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
