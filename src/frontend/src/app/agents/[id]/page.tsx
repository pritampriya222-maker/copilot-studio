'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { StatusBadge } from '../../../components/StatusBadge';
import { PageHeader } from '../../../components/PageHeader';
import { StatTile } from '../../../components/StatTile';
import { Modal } from '../../../components/Modal';
import { Icons } from '../../../components/icons';
import { apiClient, getActiveUser, getActivePlatformRole } from '../../../lib/api-client';
import {
  Agent,
  AgentDetail,
  AgentVersion,
  AgentShare,
  Conversation,
  PrincipalType,
  PermissionLevel,
  AgentUsageSummary,
  ErrorEvent,
  AuditEvent,
  AgentTelemetrySummary,
  CorrelatedTrace,
  TelemetryEvent,
} from '../../../types';
import { mockDepartments, mockEntraGroups, mockUsers } from '../../../lib/mock-data';

export default function AgentDetailPage() {
  const params = useParams();
  const agentId = params?.id as string;

  const [agent, setAgent] = useState<AgentDetail | null>(null);
  const [versions, setVersions] = useState<AgentVersion[]>([]);
  const [shares, setShares] = useState<AgentShare[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [usage, setUsage] = useState<AgentUsageSummary | null>(null);
  const [errors, setErrors] = useState<ErrorEvent[]>([]);
  const [agentAudits, setAgentAudits] = useState<AuditEvent[]>([]);
  const [agentTelemetry, setAgentTelemetry] = useState<AgentTelemetrySummary | null>(null);
  const [selectedCorrelationId, setSelectedCorrelationId] = useState<string | null>(null);
  const [traceLoading, setTraceLoading] = useState(false);
  const [activeTrace, setActiveTrace] = useState<CorrelatedTrace | null>(null);
  const [selectedTraceEvent, setSelectedTraceEvent] = useState<TelemetryEvent | null>(null);
  const [activeTab, setActiveTab] = useState<
    'overview' | 'access' | 'usage' | 'conversations' | 'telemetry' | 'audit'
  >('overview');
  const [loading, setLoading] = useState(true);

  // Access Tab View & Filter State
  const [accessViewMode, setAccessViewMode] = useState<'active' | 'history'>('active');
  const [accessSearchTerm, setAccessSearchTerm] = useState('');
  const [accessTypeFilter, setAccessTypeFilter] = useState<string>('ALL');
  const [accessPermFilter, setAccessPermFilter] = useState<string>('ALL');

  // Sharing Modal State
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [sharePrincipalType, setSharePrincipalType] = useState<PrincipalType>('EntraGroup');
  const [sharePrincipalId, setSharePrincipalId] = useState<string>('');
  const [sharePermissionLevel, setSharePermissionLevel] = useState<PermissionLevel>('User');
  const [shareExpiresAt, setShareExpiresAt] = useState<string>('');
  const [shareActionFeedback, setShareActionFeedback] = useState<string | null>(null);

  // Revocation Modal State
  const [revokeTargetShare, setRevokeTargetShare] = useState<AgentShare | null>(null);
  const [revokeReason, setRevokeReason] = useState<string>('');
  const [isRevoking, setIsRevoking] = useState(false);

  // Ownership Transfer Modal State
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferTargetUserId, setTransferTargetUserId] = useState<string>('');
  const [transferJustification, setTransferJustification] = useState<string>('');
  const [isTransferring, setIsTransferring] = useState(false);
  const [transferSuccessMsg, setTransferSuccessMsg] = useState<string | null>(null);

  const currentUser = getActiveUser();
  const currentRole = getActivePlatformRole();

  const loadData = useCallback(async () => {
    if (!agentId) return;
    try {
      const [agentData, versionData, shareData, convData, usageData, errPaged, auditPaged] = await Promise.all([
        apiClient.getAgentById(agentId),
        apiClient.getAgentVersions(agentId),
        apiClient.getAgentAccess(agentId, true),
        apiClient.getAgentConversations(agentId, { pageSize: 20 }),
        apiClient.getAgentUsage(agentId),
        apiClient.getTelemetryErrors({ pageSize: 20 }, { agentId }),
        apiClient.getAuditTrail({ pageSize: 50 }),
      ]);

      setAgent(agentData);
      setVersions(versionData.length > 0 ? versionData : (agentData?.versions || []));
      setShares(shareData);
      setConversations(convData.items || []);
      setUsage(usageData);
      setErrors(errPaged.items || []);

      try {
        const telem = await apiClient.getAgentTelemetrySummary(agentId);
        setAgentTelemetry(telem);
      } catch (e) {
        console.warn('Agent telemetry summary fetch failed:', e);
      }

      // Filter audits that reference this agent
      const relevantAudits = (auditPaged.items || []).filter(
        (a) =>
          a.resourceId === agentId ||
          (a.resource === 'Agent' && a.resourceId === agentId) ||
          (a.metadataJson && a.metadataJson.includes(agentId))
      );
      setAgentAudits(relevantAudits);
    } finally {
      setLoading(false);
    }
  }, [agentId]);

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
        const err = trace.events.find((e) => e.severity === 'Error' || e.status === 'Failed' || e.status === 'Error');
        setSelectedTraceEvent(err || trace.events[0]);
      }
    } catch (err) {
      console.error('Failed to load trace waterfall:', err);
    } finally {
      setTraceLoading(false);
    }
  };

  useEffect(() => {
    loadData();

    const handlePersonaChange = () => loadData();
    window.addEventListener('user-persona-changed', handlePersonaChange);
    return () => window.removeEventListener('user-persona-changed', handlePersonaChange);
  }, [loadData]);

  if (loading) {
    return (
      <div style={{ padding: 'var(--space-8)', textAlign: 'center', color: 'var(--color-text-muted)' }}>
        Loading agent governance hub...
      </div>
    );
  }

  if (!agent) {
    return (
      <div style={{ padding: 'var(--space-8)', textAlign: 'center' }}>
        <h3>Agent not found</h3>
        <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-sm)' }}>
          The requested agent does not exist or has been de-provisioned.
        </p>
        <Link href="/agents" className="btn btn-secondary" style={{ marginTop: 'var(--space-4)' }}>
          ← Back to Catalog
        </Link>
      </div>
    );
  }

  const isOwner =
    agent.primaryOwnerId === currentUser.id ||
    agent.creatorId === currentUser.id ||
    (agent.owners && agent.owners.some((o) => o.userId === currentUser.id)) ||
    (shares && shares.some((s) => !s.revokedAtUtc && s.principalType === 'User' && s.principalId === currentUser.id && (s.permissionLevel === 'CoOwner' || s.permissionLevel === 'Admin'))) ||
    currentRole === 'GlobalAdmin' ||
    currentRole === 'Platform Administrator' ||
    currentRole === 'Agent Administrator';

  const handleCreateShare = async () => {
    if (!sharePrincipalId && sharePrincipalType !== 'OrganizationWide') {
      alert('Please select a recipient principal.');
      return;
    }

    let displayName = 'Unknown';
    if (sharePrincipalType === 'User') {
      displayName = mockUsers.find((u) => u.id === sharePrincipalId)?.displayName || 'User';
    } else if (sharePrincipalType === 'EntraGroup') {
      displayName = mockEntraGroups.find((g) => g.id === sharePrincipalId)?.displayName || 'Security Group';
    } else if (sharePrincipalType === 'Department') {
      displayName = mockDepartments.find((d) => d.id === sharePrincipalId)?.name || 'Department';
    } else {
      displayName = 'Organization-Wide (All Staff)';
    }

    if (
      agent.dataClassification === 'Restricted' &&
      (sharePrincipalType === 'OrganizationWide' || sharePrincipalType === 'Department')
    ) {
      alert(
        'Enterprise Policy Violation: Agents classified as Restricted cannot be shared Organization-Wide or Department-Wide. Only individual vetted employees or specific security groups are permitted.'
      );
      return;
    }

    try {
      await apiClient.createAgentShare(agent.id, {
        principalType: sharePrincipalType,
        principalId: sharePrincipalId || 'org-all',
        principalDisplayName: displayName,
        permissionLevel: sharePermissionLevel,
        expiresAtUtc: shareExpiresAt ? new Date(shareExpiresAt).toISOString() : undefined,
      });

      const [updatedShares, auditPaged] = await Promise.all([
        apiClient.getAgentAccess(agent.id, true),
        apiClient.getAuditTrail({ pageSize: 50 }),
      ]);
      setShares(updatedShares);
      const relevantAudits = (auditPaged.items || []).filter(
        (a) =>
          a.resourceId === agentId ||
          (a.resource === 'Agent' && a.resourceId === agentId) ||
          (a.metadataJson && a.metadataJson.includes(agentId))
      );
      setAgentAudits(relevantAudits);

      setIsShareModalOpen(false);
      setSharePrincipalId('');
      setShareExpiresAt('');
      setShareActionFeedback(`Access granted to ${displayName} (${sharePermissionLevel}). Immutable audit event logged.`);
      setTimeout(() => setShareActionFeedback(null), 6000);
    } catch (err: any) {
      alert(`Failed to grant access: ${err?.message || 'Server error'}`);
    }
  };

  const handleOpenRevokeModal = (share: AgentShare) => {
    setRevokeTargetShare(share);
    setRevokeReason('');
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTargetShare) return;
    if (!revokeReason.trim()) {
      alert('Please provide a justification for revoking access. This is required for governance audit compliance.');
      return;
    }

    setIsRevoking(true);
    try {
      await apiClient.revokeAgentShare(agent.id, revokeTargetShare.id, revokeReason.trim());

      const [updatedShares, auditPaged] = await Promise.all([
        apiClient.getAgentAccess(agent.id, true),
        apiClient.getAuditTrail({ pageSize: 50 }),
      ]);
      setShares(updatedShares);
      const relevantAudits = (auditPaged.items || []).filter(
        (a) =>
          a.resourceId === agentId ||
          (a.resource === 'Agent' && a.resourceId === agentId) ||
          (a.metadataJson && a.metadataJson.includes(agentId))
      );
      setAgentAudits(relevantAudits);

      setRevokeTargetShare(null);
      setShareActionFeedback(`Access for ${revokeTargetShare.principalDisplayName} was revoked. Revocation reason recorded in audit log.`);
      setTimeout(() => setShareActionFeedback(null), 6000);
    } catch (err: any) {
      alert(`Failed to revoke access: ${err?.message || 'Server error'}`);
    } finally {
      setIsRevoking(false);
    }
  };

  const handleTransferOwnership = async () => {
    if (!transferTargetUserId) {
      alert('Please select the new primary owner.');
      return;
    }

    setIsTransferring(true);
    try {
      const updated = await apiClient.transferOwnership(agent.id, {
        newOwnerUserId: transferTargetUserId,
        justification: transferJustification.trim() || 'Primary ownership administrative transfer',
      });

      setAgent(updated);
      setIsTransferModalOpen(false);
      setTransferSuccessMsg(
        `Primary ownership transferred successfully to ${updated.primaryOwnerName}. Creator identity remains intact for audit integrity.`
      );

      // Refresh audits
      const auditPaged = await apiClient.getAuditTrail({ pageSize: 50 });
      const relevantAudits = (auditPaged.items || []).filter(
        (a) =>
          a.resourceId === agentId ||
          (a.resource === 'Agent' && a.resourceId === agentId) ||
          (a.metadataJson && a.metadataJson.includes(agentId))
      );
      setAgentAudits(relevantAudits);
    } catch (err: any) {
      alert(`Transfer failed: ${err.message || 'Server error'}`);
    } finally {
      setIsTransferring(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <PageHeader
        eyebrow="Agent Inventory"
        title={agent.displayName}
        description={agent.description}
      >
        {isOwner && (
          <>
            <button className="btn btn-secondary" onClick={() => setIsTransferModalOpen(true)}>
              Transfer Ownership
            </button>
            <button className="btn btn-primary" onClick={() => setIsShareModalOpen(true)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Icons.Lock size={13} />
              <span>Manage Sharing</span>
            </button>
          </>
        )}
        <a
          href="https://copilotstudio.microsoft.com"
          target="_blank"
          rel="noreferrer"
          className="btn btn-secondary"
          title="Open in Microsoft Copilot Studio authoring canvas"
        >
          Authoring Canvas ↗
        </a>
      </PageHeader>

      {/* Header Hub Banner */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          backgroundColor: 'var(--color-bg-surface)',
          padding: 'var(--space-6)',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--color-border-subtle)',
          boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
        }}
      >
        <div style={{ display: 'flex', gap: 'var(--space-4)' }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 'var(--radius-lg)',
              background: 'linear-gradient(135deg, var(--color-primary), var(--color-copilot))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '26px',
              color: '#fff',
              flexShrink: 0,
            }}
          >
            <Icons.Agent size={28} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
              <StatusBadge status={agent.publicationStatus} />
              <StatusBadge status={agent.dataClassification} />
              <span
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  padding: '2px 8px',
                  borderRadius: '12px',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: 'var(--color-text-secondary)',
                }}
              >
                v{agent.externalVersion || '1.0'}
              </span>
            </div>
            <div
              style={{
                display: 'flex',
                gap: 'var(--space-4)',
                marginTop: 'var(--space-3)',
                fontSize: 'var(--font-size-xs)',
                color: 'var(--color-text-muted)',
                flexWrap: 'wrap',
              }}
            >
              <span>
                Owner: <strong>{agent.primaryOwnerName || 'Unassigned'}</strong>
              </span>
              <span>•</span>
              <span>
                Creator: <strong>{agent.creatorName || 'Enterprise Author'}</strong> (Original Author)
              </span>
              <span>•</span>
              <span>Environment: <strong>{agent.environmentName || 'PowerPlatform Prod'}</strong></span>
              <span>•</span>
              <span>Copilot Studio Bot GUID: <code>{agent.externalIdentifier?.slice(0, 24)}...</code></span>
            </div>
          </div>
        </div>
      </div>

      {/* Success Notification Banner */}
      {transferSuccessMsg && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'rgba(40, 167, 69, 0.12)',
            border: '1px solid var(--color-success)',
            color: 'var(--color-success-text)',
            fontSize: 'var(--font-size-sm)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{transferSuccessMsg}</span>
          <button
            type="button"
            onClick={() => setTransferSuccessMsg(null)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', display: 'inline-flex', alignItems: 'center' }}
            aria-label="Close notification"
          >
            <Icons.Close size={14} />
          </button>
        </div>
      )}

      {/* 6 Core Tabs Navigation */}
      <div style={{ display: 'flex', gap: 'var(--space-1)', borderBottom: '1px solid var(--color-border-subtle)', overflowX: 'auto' }}>
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'access', label: `Access & Sharing (${shares.filter((s) => !s.revokedAtUtc).length})` },
          { id: 'usage', label: 'Usage & Latency' },
          { id: 'conversations', label: `Conversations (${conversations.length})` },
          { id: 'telemetry', label: `Telemetry & Errors (${errors.length})` },
          { id: 'audit', label: `Audit Log (${agentAudits.length})` },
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

      {/* Tab 1: Overview */}
      {activeTab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {/* Top 6 KPI Metric Cards */}
          <div className="stat-grid stagger">
            <StatTile
              label="Active Users"
              value={(agent.activeUsersCount ?? 42).toLocaleString()}
              subtext="Unique employees interacting"
              icon={<Icons.Users size={16} />}
              accent="var(--accent-emerald)"
            />
            <StatTile
              label="Total Sessions"
              value={(agent.totalSessionsCount ?? 180).toLocaleString()}
              subtext="Conversational sessions"
              icon={<Icons.Conversation size={16} />}
              accent="var(--accent-indigo)"
            />
            <StatTile
              label="Message Volume"
              value={(agent.totalMessagesCount ?? 720).toLocaleString()}
              subtext="Dialogue turns processed"
              icon={<Icons.Analytics size={16} />}
              accent="var(--accent-cyan)"
            />
            <StatTile
              label="Success Rate"
              value={`${agent.successRatePercentage ?? 98.8}%`}
              subtext="Intent resolution rate"
              icon={<Icons.Check size={16} />}
              accent="var(--accent-teal)"
            />
            <StatTile
              label="Error Rate"
              value={`${agent.errorRatePercentage ?? 1.2}%`}
              subtext="Runtime & tool exceptions"
              icon={<Icons.AlertTriangle size={16} />}
              accent="var(--accent-amber)"
            />
            <StatTile
              label="Average Latency"
              value={`${agent.averageLatencyMs ?? 680}ms`}
              subtext="End-to-end model turn latency"
              icon={<Icons.Observability size={16} />}
              accent="var(--accent-violet)"
            />
          </div>

          {/* 3 Governance Metadata Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 'var(--space-6)' }}>
            {/* Card 1: Creator & Origin (Immutable) */}
            <div className="table-container" style={{ padding: 'var(--space-5)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
                <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, margin: 0 }}>
                  Original Creator Identity
                </h3>
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    backgroundColor: 'rgba(0, 120, 212, 0.1)',
                    color: 'var(--color-primary)',
                    padding: '2px 8px',
                    borderRadius: '4px',
                  }}
                >
                  Immutable Author
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', fontSize: 'var(--font-size-sm)' }}>
                <div>
                  <span style={{ color: 'var(--color-text-muted)' }}>Original Author:</span>{' '}
                  <strong style={{ color: 'var(--color-text-primary)' }}>{agent.creatorName || 'Enterprise Author'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--color-text-muted)' }}>Author Email:</span>{' '}
                  <code>{agent.creatorEmail || 'author@contoso.com'}</code>
                </div>
                <div>
                  <span style={{ color: 'var(--color-text-muted)' }}>Created Timestamp:</span>{' '}
                  <strong>{agent.createdAtUtc ? new Date(agent.createdAtUtc).toLocaleString() : 'Recent'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--color-text-muted)' }}>Originating System:</span>{' '}
                  <span>{agent.sourceSystem} (Microsoft Copilot Studio)</span>
                </div>
                <div>
                  <span style={{ color: 'var(--color-text-muted)' }}>Copilot Bot GUID:</span>{' '}
                  <code style={{ fontSize: '11px' }}>{agent.externalIdentifier}</code>
                </div>
              </div>
            </div>

            {/* Card 2: Primary Owner & Reassignment */}
            <div className="table-container" style={{ padding: 'var(--space-5)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
                <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, margin: 0 }}>
                  Primary Owner (Responsible)
                </h3>
                {isOwner && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setIsTransferModalOpen(true)}
                    style={{ fontSize: '11px', padding: '3px 8px' }}
                  >
                    ⇄ Transfer
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', fontSize: 'var(--font-size-sm)' }}>
                <div>
                  <span style={{ color: 'var(--color-text-muted)' }}>Current Primary Owner:</span>{' '}
                  <strong style={{ color: 'var(--color-text-primary)' }}>{agent.primaryOwnerName || 'Unassigned'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--color-text-muted)' }}>Owner Email:</span>{' '}
                  <code>{agent.primaryOwnerEmail || 'owner@contoso.com'}</code>
                </div>
                <div>
                  <span style={{ color: 'var(--color-text-muted)' }}>Last Modified:</span>{' '}
                  <strong>{agent.lastModifiedAtUtc ? new Date(agent.lastModifiedAtUtc).toLocaleString() : 'Recent'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--color-text-muted)' }}>Last Activity:</span>{' '}
                  <span>{agent.lastActivityAtUtc ? new Date(agent.lastActivityAtUtc).toLocaleString() : 'Active within 15 minutes'}</span>
                </div>
                <div>
                  <span style={{ color: 'var(--color-text-muted)' }}>Department:</span>{' '}
                  <strong>{agent.departmentName || agent.departmentCode || 'General Enterprise'}</strong>
                </div>
              </div>
            </div>

            {/* Card 3: Environment & Lifecycle */}
            <div className="table-container" style={{ padding: 'var(--space-5)' }}>
              <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, marginBottom: 'var(--space-3)' }}>
                Environment & Governance Policy
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', fontSize: 'var(--font-size-sm)' }}>
                <div>
                  <span style={{ color: 'var(--color-text-muted)' }}>Environment:</span>{' '}
                  <strong>{agent.environmentName || 'PowerPlatform Prod'}</strong> ({agent.region || 'East US'})
                </div>
                <div>
                  <span style={{ color: 'var(--color-text-muted)' }}>Environment Type:</span>{' '}
                  <span style={{ fontWeight: 600 }}>{agent.environmentType || 'Production'}</span>
                </div>
                <div>
                  <span style={{ color: 'var(--color-text-muted)' }}>Published Status:</span>{' '}
                  <StatusBadge status={agent.publicationStatus} />
                </div>
                <div>
                  <span style={{ color: 'var(--color-text-muted)' }}>Data Classification:</span>{' '}
                  <StatusBadge status={agent.dataClassification} />
                </div>
                <div>
                  <span style={{ color: 'var(--color-text-muted)' }}>Sharing Policy:</span>{' '}
                  <strong>{agent.sharingPolicy}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Version History Table */}
          <div className="table-container" style={{ padding: 'var(--space-5)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
              <div>
                <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, margin: 0 }}>
                  Agent Version History
                </h3>
                <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', margin: '2px 0 0' }}>
                  Auditable lifecycle versions published through Copilot Studio and governed by the platform.
                </p>
              </div>
              <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                {versions.length} Version{versions.length !== 1 ? 's' : ''} Recorded
              </span>
            </div>

            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--font-size-sm)' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border-default)', backgroundColor: 'var(--color-bg-subtle)' }}>
                  <th style={{ padding: '8px 12px', textAlign: 'left', fontSize: '11px', textTransform: 'uppercase' }}>Version</th>
                  <th style={{ padding: '8px 12px', textAlign: 'left', fontSize: '11px', textTransform: 'uppercase' }}>Status</th>
                  <th style={{ padding: '8px 12px', textAlign: 'left', fontSize: '11px', textTransform: 'uppercase' }}>Created By</th>
                  <th style={{ padding: '8px 12px', textAlign: 'left', fontSize: '11px', textTransform: 'uppercase' }}>Created Date</th>
                  <th style={{ padding: '8px 12px', textAlign: 'left', fontSize: '11px', textTransform: 'uppercase' }}>Changelog / Release Notes</th>
                </tr>
              </thead>
              <tbody>
                {versions.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ padding: '16px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                      No versions registered yet.
                    </td>
                  </tr>
                ) : (
                  versions.map((v) => {
                    const isCurrent = v.status === 'Active' || v.status === 'Published';
                    const isSuperseded = v.status === 'Superseded';
                    const badgeBg = isCurrent
                      ? 'rgba(40, 167, 69, 0.12)'
                      : isSuperseded
                      ? 'rgba(108, 117, 125, 0.12)'
                      : 'rgba(255, 193, 7, 0.15)';
                    const badgeFg = isCurrent ? '#28a745' : isSuperseded ? '#6c757d' : '#d39e00';

                    return (
                      <tr key={v.id} style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
                        <td style={{ padding: '10px 12px', fontWeight: 600, color: 'var(--color-primary)' }}>
                          v{v.versionNumber}
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <span
                            style={{
                              backgroundColor: badgeBg,
                              color: badgeFg,
                              padding: '2px 8px',
                              borderRadius: '10px',
                              fontSize: '11px',
                              fontWeight: 700,
                            }}
                          >
                            {v.status}
                          </span>
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <div style={{ fontWeight: 500 }}>{v.createdByName || 'Enterprise Author'}</div>
                          <div style={{ fontSize: '10px', color: 'var(--color-text-muted)' }}>
                            {v.createdByEmail || ''}
                          </div>
                        </td>
                        <td style={{ padding: '10px 12px', color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
                          {v.createdAtUtc ? new Date(v.createdAtUtc).toLocaleString() : 'Recent'}
                        </td>
                        <td style={{ padding: '10px 12px', color: 'var(--color-text-secondary)', fontSize: '12px' }}>
                          {v.changelog || 'Standard conversational model iteration and grounding update.'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Access & Sharing Matrix */}
      {activeTab === 'access' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {/* Action Feedback Banner */}
          {shareActionFeedback && (
            <div
              style={{
                padding: '10px 16px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'rgba(40, 167, 69, 0.12)',
                border: '1px solid rgba(40, 167, 69, 0.3)',
                color: '#28a745',
                fontSize: 'var(--font-size-sm)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span>{shareActionFeedback}</span>
              <button
                type="button"
                onClick={() => setShareActionFeedback(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', display: 'inline-flex', alignItems: 'center' }}
                aria-label="Close feedback"
              >
                <Icons.Close size={14} />
              </button>
            </div>
          )}

          {/* Header & Main Actions */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 'var(--space-3)' }}>
            <div>
              <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, margin: 0 }}>
                Agent Access Matrix & Authorization Grants
              </h3>
              <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', margin: '2px 0 0' }}>
                Manage individual users, Entra security groups, and department-wide runtime access and co-ownership rights.
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              {isOwner ? (
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => setIsShareModalOpen(true)}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <span>Share Agent</span>
                </button>
              ) : (
                <span
                  style={{
                    fontSize: 'var(--font-size-xs)',
                    color: 'var(--color-text-muted)',
                    backgroundColor: 'var(--color-bg-inset)',
                    padding: '4px 10px',
                    borderRadius: '4px',
                    border: '1px solid var(--color-border-subtle)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Icons.Lock size={12} />
                  <span>Access modification restricted to Owners & Administrators</span>
                </span>
              )}
            </div>
          </div>

          {/* View Mode Toggle & Filter Bar */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 'var(--space-3)',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px',
              backgroundColor: 'var(--color-bg-surface)',
              border: '1px solid var(--color-border-subtle)',
              borderRadius: 'var(--radius-md)',
            }}
          >
            {/* View Mode Tabs: Active vs History */}
            <div style={{ display: 'flex', gap: '4px', background: 'var(--color-bg-inset)', padding: '3px', borderRadius: '6px' }}>
              <button
                type="button"
                onClick={() => setAccessViewMode('active')}
                style={{
                  padding: '5px 12px',
                  fontSize: 'var(--font-size-xs)',
                  fontWeight: accessViewMode === 'active' ? 600 : 500,
                  backgroundColor: accessViewMode === 'active' ? 'var(--color-bg-surface)' : 'transparent',
                  color: accessViewMode === 'active' ? 'var(--color-primary)' : 'var(--color-text-secondary)',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  boxShadow: accessViewMode === 'active' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                }}
              >
                Active Grants ({shares.filter((s) => !s.revokedAtUtc).length})
              </button>
              <button
                type="button"
                onClick={() => setAccessViewMode('history')}
                style={{
                  padding: '5px 12px',
                  fontSize: 'var(--font-size-xs)',
                  fontWeight: accessViewMode === 'history' ? 600 : 500,
                  backgroundColor: accessViewMode === 'history' ? 'var(--color-bg-surface)' : 'transparent',
                  color: accessViewMode === 'history' ? 'var(--color-primary)' : 'var(--color-text-secondary)',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  boxShadow: accessViewMode === 'history' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                }}
              >
                Access History & Revocations ({shares.length})
              </button>
            </div>

            {/* Filter and Search Inputs */}
            <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', alignItems: 'center' }}>
              {/* Search Principal */}
              <input
                type="text"
                value={accessSearchTerm}
                onChange={(e) => setAccessSearchTerm(e.target.value)}
                placeholder="Search principal name or ID..."
                style={{
                  padding: '5px 10px',
                  fontSize: 'var(--font-size-xs)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--color-border-default)',
                  minWidth: '200px',
                }}
              />

              {/* Principal Type Filter */}
              <select
                value={accessTypeFilter}
                onChange={(e) => setAccessTypeFilter(e.target.value)}
                style={{
                  padding: '5px 10px',
                  fontSize: 'var(--font-size-xs)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--color-border-default)',
                }}
              >
                <option value="ALL">All Principal Types</option>
                <option value="User">Individual Employees (User)</option>
                <option value="EntraGroup">Entra Security Groups</option>
                <option value="Department">Department-Wide</option>
                <option value="OrganizationWide">Organization-Wide</option>
              </select>

              {/* Permission Level Filter */}
              <select
                value={accessPermFilter}
                onChange={(e) => setAccessPermFilter(e.target.value)}
                style={{
                  padding: '5px 10px',
                  fontSize: 'var(--font-size-xs)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--color-border-default)',
                }}
              >
                <option value="ALL">All Permissions</option>
                <option value="USE">USE (End-User)</option>
                <option value="EDIT">EDIT (Contributor)</option>
                <option value="MANAGE">MANAGE (Co-Owner)</option>
              </select>

              {(accessSearchTerm || accessTypeFilter !== 'ALL' || accessPermFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setAccessSearchTerm('');
                    setAccessTypeFilter('ALL');
                    setAccessPermFilter('ALL');
                  }}
                  style={{
                    fontSize: '11px',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    background: 'transparent',
                    border: '1px solid var(--color-border-subtle)',
                    cursor: 'pointer',
                    color: 'var(--color-text-muted)',
                  }}
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Access Matrix Table */}
          <div className="table-container">
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--font-size-sm)' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border-default)', backgroundColor: 'var(--color-bg-subtle)' }}>
                  <th style={{ padding: '10px 14px', textAlign: 'left', fontSize: '11px', textTransform: 'uppercase' }}>Recipient Principal</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left', fontSize: '11px', textTransform: 'uppercase' }}>Type</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left', fontSize: '11px', textTransform: 'uppercase' }}>Permission</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left', fontSize: '11px', textTransform: 'uppercase' }}>Granted By & Date</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left', fontSize: '11px', textTransform: 'uppercase' }}>Status / Lifecycle</th>
                  <th style={{ padding: '10px 14px', textAlign: 'center', fontSize: '11px', textTransform: 'uppercase' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const filtered = shares
                    .filter((s) => accessViewMode === 'history' || !s.revokedAtUtc)
                    .filter((s) => {
                      if (accessTypeFilter !== 'ALL' && s.principalType !== accessTypeFilter) return false;
                      if (accessPermFilter !== 'ALL') {
                        const code = s.permissionLevel === 'CoOwner' || s.permissionLevel === 'Admin' ? 'MANAGE' :
                                     s.permissionLevel === 'Contributor' ? 'EDIT' : 'USE';
                        if (code !== accessPermFilter) return false;
                      }
                      if (accessSearchTerm.trim()) {
                        const term = accessSearchTerm.toLowerCase();
                        const matchName = s.principalDisplayName?.toLowerCase().includes(term);
                        const matchId = s.principalId?.toLowerCase().includes(term);
                        const matchActor = s.sharedByName?.toLowerCase().includes(term);
                        if (!matchName && !matchId && !matchActor) return false;
                      }
                      return true;
                    });

                  if (filtered.length === 0) {
                    return (
                      <tr>
                        <td colSpan={6} style={{ padding: '32px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                          {accessViewMode === 'active'
                            ? 'No active shares match your criteria. Agent is restricted to authorized owners.'
                            : 'No access history records match your search or filter criteria.'}
                        </td>
                      </tr>
                    );
                  }

                  return filtered.map((share) => {
                    const isRevoked = !!share.revokedAtUtc;
                    const permCode = share.permissionLevel === 'CoOwner' || share.permissionLevel === 'Admin' ? 'MANAGE' :
                                     share.permissionLevel === 'Contributor' ? 'EDIT' : 'USE';

                    const permBadgeStyle =
                      permCode === 'MANAGE'
                        ? { bg: 'rgba(0, 120, 212, 0.12)', fg: '#0078d4', desc: 'Co-Owner (Full Admin)' }
                        : permCode === 'EDIT'
                        ? { bg: 'rgba(111, 66, 193, 0.12)', fg: '#6f42c1', desc: 'Contributor (Edit & Test)' }
                        : { bg: 'rgba(40, 167, 69, 0.12)', fg: '#28a745', desc: 'User (Interact & Run)' };

                    const typeBadgeStyle =
                      share.principalType === 'User'
                        ? { bg: 'rgba(0, 120, 212, 0.08)', fg: 'var(--color-primary)' }
                        : share.principalType === 'EntraGroup'
                        ? { bg: 'rgba(111, 66, 193, 0.08)', fg: '#6f42c1' }
                        : share.principalType === 'Department'
                        ? { bg: 'rgba(253, 126, 20, 0.08)', fg: '#fd7e14' }
                        : { bg: 'rgba(32, 201, 151, 0.08)', fg: '#20c997' };

                    return (
                      <tr
                        key={share.id}
                        style={{
                          borderBottom: '1px solid var(--color-border-subtle)',
                          opacity: isRevoked ? 0.75 : 1,
                          backgroundColor: isRevoked ? 'rgba(220, 53, 69, 0.02)' : 'transparent',
                        }}
                      >
                        {/* Principal Name & ID */}
                        <td style={{ padding: '10px 14px' }}>
                          <div style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>
                            {share.principalDisplayName}
                          </div>
                          <div style={{ fontSize: '10px', color: 'var(--color-text-muted)', fontFamily: 'monospace' }}>
                            {share.principalId}
                          </div>
                        </td>

                        {/* Principal Type Badge */}
                        <td style={{ padding: '10px 14px' }}>
                          <span
                            style={{
                              backgroundColor: typeBadgeStyle.bg,
                              color: typeBadgeStyle.fg,
                              padding: '2px 8px',
                              borderRadius: '10px',
                              fontSize: '11px',
                              fontWeight: 600,
                            }}
                          >
                            {share.principalType === 'EntraGroup'
                              ? 'Entra Group'
                              : share.principalType === 'OrganizationWide'
                              ? 'Org-Wide'
                              : share.principalType}
                          </span>
                        </td>

                        {/* Permission Level */}
                        <td style={{ padding: '10px 14px' }}>
                          <span
                            style={{
                              backgroundColor: permBadgeStyle.bg,
                              color: permBadgeStyle.fg,
                              padding: '2px 8px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: 700,
                              display: 'inline-block',
                            }}
                          >
                            {permCode}
                          </span>
                          <div style={{ fontSize: '10px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                            {permBadgeStyle.desc}
                          </div>
                        </td>

                        {/* Granted By & Date */}
                        <td style={{ padding: '10px 14px' }}>
                          <div style={{ fontSize: '12px', fontWeight: 500 }}>
                            {share.sharedByName || 'Enterprise Administrator'}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                            {new Date(share.sharedAtUtc).toLocaleDateString()} at {new Date(share.sharedAtUtc).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                          {share.expiresAtUtc && (
                            <div style={{ fontSize: '10px', color: '#d39e00' }}>
                              Expires: {new Date(share.expiresAtUtc).toLocaleDateString()}
                            </div>
                          )}
                        </td>

                        {/* Status / Revocation Details */}
                        <td style={{ padding: '10px 14px' }}>
                          {!isRevoked ? (
                            <span
                              style={{
                                backgroundColor: 'rgba(40, 167, 69, 0.12)',
                                color: '#28a745',
                                padding: '2px 8px',
                                borderRadius: '10px',
                                fontSize: '11px',
                                fontWeight: 700,
                              }}
                            >
                              Active
                            </span>
                          ) : (
                            <div>
                              <span
                                style={{
                                  backgroundColor: 'rgba(220, 53, 69, 0.12)',
                                  color: '#dc3545',
                                  padding: '2px 8px',
                                  borderRadius: '10px',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                }}
                              >
                                Revoked
                              </span>
                              <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                                {share.revokedAtUtc ? new Date(share.revokedAtUtc).toLocaleDateString() : 'Previously'}
                              </div>
                              {share.revocationReason && (
                                <div
                                  style={{
                                    fontSize: '10px',
                                    color: 'var(--color-danger)',
                                    fontStyle: 'italic',
                                    marginTop: '2px',
                                    maxWidth: '220px',
                                  }}
                                >
                                  &ldquo;{share.revocationReason}&rdquo;
                                </div>
                              )}
                            </div>
                          )}
                        </td>

                        {/* Action Column */}
                        <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                          {!isRevoked ? (
                            isOwner ? (
                              <button
                                type="button"
                                onClick={() => handleOpenRevokeModal(share)}
                                style={{
                                  background: 'transparent',
                                  border: '1px solid var(--color-danger)',
                                  color: 'var(--color-danger)',
                                  borderRadius: '4px',
                                  padding: '3px 10px',
                                  fontSize: '11px',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                }}
                              >
                                Revoke
                              </button>
                            ) : (
                              <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>Managed</span>
                            )
                          ) : (
                            <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>Audited</span>
                          )}
                        </td>
                      </tr>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Usage & Latency */}
      {activeTab === 'usage' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <div className="stat-grid stagger">
            <StatTile
              label="Active Sessions (24h)"
              value={(usage?.activeSessions24h || agent.totalSessionsCount || 180).toLocaleString()}
              subtext="Total user interaction sessions"
              icon={<Icons.Conversation size={16} />}
              accent="var(--accent-indigo)"
            />
            <StatTile
              label="Unique Users (24h)"
              value={(usage?.uniqueUsers24h || agent.activeUsersCount || 42).toLocaleString()}
              subtext="Distinct Entra ID identities"
              icon={<Icons.Users size={16} />}
              accent="var(--accent-emerald)"
            />
            <StatTile
              label="Average Turn Latency"
              value={`${usage?.averageLatencyMs || agent.averageLatencyMs || 680}ms`}
              subtext={`P95: ${usage?.p95LatencyMs || 1120}ms`}
              icon={<Icons.Observability size={16} />}
              accent="var(--accent-teal)"
            />
            <StatTile
              label="Estimated Token Spend"
              value={`$${(usage?.estimatedSpendUsd || 14.5).toFixed(2)}`}
              subtext={`${((usage?.totalTokensUsed24h || 450000) / 1000).toFixed(0)}k tokens consumed`}
              icon={<Icons.Analytics size={16} />}
              accent="var(--accent-amber)"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 'var(--space-6)' }}>
            <div className="table-container" style={{ padding: 'var(--space-5)' }}>
              <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>
                Response Latency Distribution (Azure App Insights)
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--font-size-xs)' }}>
                    <span>P50 Latency (Median)</span>
                    <strong>{Math.round((usage?.averageLatencyMs || agent.averageLatencyMs || 680) * 0.7)}ms</strong>
                  </div>
                  <div style={{ height: 6, backgroundColor: 'var(--color-bg-subtle)', borderRadius: 4, marginTop: 4 }}>
                    <div style={{ width: '38%', height: '100%', backgroundColor: 'var(--color-success)', borderRadius: 4 }} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--font-size-xs)' }}>
                    <span>P90 Latency</span>
                    <strong>{usage?.averageLatencyMs || agent.averageLatencyMs || 750}ms</strong>
                  </div>
                  <div style={{ height: 6, backgroundColor: 'var(--color-bg-subtle)', borderRadius: 4, marginTop: 4 }}>
                    <div style={{ width: '65%', height: '100%', backgroundColor: 'var(--color-warning)', borderRadius: 4 }} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--font-size-xs)' }}>
                    <span>P95 Latency</span>
                    <strong>{usage?.p95LatencyMs || 1120}ms</strong>
                  </div>
                  <div style={{ height: 6, backgroundColor: 'var(--color-bg-subtle)', borderRadius: 4, marginTop: 4 }}>
                    <div style={{ width: '85%', height: '100%', backgroundColor: 'var(--color-danger)', borderRadius: 4 }} />
                  </div>
                </div>
              </div>
            </div>

            <div className="table-container" style={{ padding: 'var(--space-5)' }}>
              <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>
                Model Consumption Profile
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', fontSize: 'var(--font-size-sm)' }}>
                <div>Foundation Model: <strong>OpenAI GPT-4o (Azure Hosted)</strong></div>
                <div>24h Token Volume: <strong>{((usage?.totalTokensUsed24h || 450000) / 1000).toLocaleString()}k tokens</strong></div>
                <div>Estimated Daily Cost: <strong>${(usage?.estimatedSpendUsd || 14.5).toFixed(2)} USD</strong></div>
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: 'var(--space-2)' }}>
                  Telemetry source: Azure Monitor Application Insights custom events.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Conversations */}
      {activeTab === 'conversations' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div className="table-container">
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--font-size-sm)' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border-default)', backgroundColor: 'var(--color-bg-subtle)' }}>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>Session Time</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>User / Identity</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>Channel</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Messages</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>PII Flag</th>
                  <th style={{ padding: '10px 14px', textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {conversations.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ padding: '24px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                      No recent conversations logged for this agent.
                    </td>
                  </tr>
                ) : (
                  conversations.map((c) => (
                    <tr key={c.id} style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
                      <td style={{ padding: '10px 14px', color: 'var(--color-text-muted)' }}>
                        {new Date(c.startedAtUtc).toLocaleString()}
                      </td>
                      <td style={{ padding: '10px 14px', fontWeight: 600 }}>{c.userName}</td>
                      <td style={{ padding: '10px 14px' }}>
                        <span className="badge badge-internal">{c.channel}</span>
                      </td>
                      <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 600 }}>
                        {c.messageCount}
                      </td>
                      <td style={{ padding: '10px 14px' }}>
                        {c.hasPiiDetected ? (
                          <span style={{ color: 'var(--color-danger)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Icons.Shield size={12} />
                            <span>PII Masked</span>
                          </span>
                        ) : (
                          <span style={{ color: 'var(--color-text-muted)' }}>Clean</span>
                        )}
                      </td>
                      <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                        <Link href={`/conversations/${c.id}`} className="btn btn-secondary btn-sm" style={{ padding: '2px 8px', fontSize: '11px' }}>
                          View Transcript →
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 5: Telemetry & Errors */}
      {activeTab === 'telemetry' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {/* Top 5 Agent Telemetry Metric Cards */}
          <div className="stat-grid stagger">
            <StatTile
              label="Request Volume"
              value={(agentTelemetry?.requestCount || usage?.activeSessions24h || 0).toLocaleString()}
              delta="Total agent turns"
              icon={<Icons.Analytics size={16} />}
              accent="var(--accent-indigo)"
            />
            <StatTile
              label="Success Rate"
              value={`${(agentTelemetry?.successRatePercentage ?? (100 - (usage?.errorRatePercentage || 0))).toFixed(1)}%`}
              delta="SLA Target 99.0%"
              isPositive={(agentTelemetry?.successRatePercentage ?? 99) >= 99}
              icon={<Icons.Check size={16} />}
              accent="var(--accent-emerald)"
            />
            <StatTile
              label="Error Count"
              value={(agentTelemetry?.errorCount || errors.length).toString()}
              delta={`${((agentTelemetry?.errorCount || errors.length) > 0 ? 'Requires attention' : 'Nominal')}`}
              isPositive={(agentTelemetry?.errorCount || errors.length) === 0}
              icon={<Icons.AlertTriangle size={16} />}
              accent="var(--accent-rose)"
            />
            <StatTile
              label="Average Latency"
              value={`${(agentTelemetry?.averageLatencyMs || usage?.averageLatencyMs || 0).toFixed(0)} ms`}
              delta="Turn round-trip"
              icon={<Icons.Observability size={16} />}
              accent="var(--accent-teal)"
            />
            <StatTile
              label="P95 Latency"
              value={`${(agentTelemetry?.p95LatencyMs || usage?.p95LatencyMs || 0).toFixed(0)} ms`}
              delta="SLA Target < 1200ms"
              icon={<Icons.Observability size={16} />}
              accent="var(--accent-violet)"
            />
          </div>

          {/* Recent Canonical Telemetry Events for Agent */}
          <div className="card" style={{ padding: 'var(--space-5)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
              <div>
                <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, margin: 0 }}>
                  Recent Agent Telemetry Events
                </h3>
                <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                  Invocations, model executions, knowledge searches, and connector calls
                </span>
              </div>
            </div>

            <div className="table-container">
              <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--font-size-sm)' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--color-border-default)', backgroundColor: 'var(--color-bg-subtle)' }}>
                    <th style={{ padding: '10px 14px', textAlign: 'left' }}>Timestamp</th>
                    <th style={{ padding: '10px 14px', textAlign: 'left' }}>Event Type</th>
                    <th style={{ padding: '10px 14px', textAlign: 'left' }}>Source</th>
                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Duration</th>
                    <th style={{ padding: '10px 14px', textAlign: 'left' }}>Status</th>
                    <th style={{ padding: '10px 14px', textAlign: 'left' }}>Correlation ID</th>
                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Trace Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(!agentTelemetry?.recentEvents || agentTelemetry.recentEvents.length === 0) ? (
                    <tr>
                      <td colSpan={7} style={{ padding: '24px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                        No canonical telemetry events logged for this agent yet.
                      </td>
                    </tr>
                  ) : (
                    agentTelemetry.recentEvents.map((evt) => (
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
                            Waterfall Trace
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Errors & Exceptions Table */}
          <div className="card" style={{ padding: 'var(--space-5)' }}>
            <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>
              Diagnostic Errors & Exceptions ({errors.length})
            </h3>
            <div className="table-container">
              <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--font-size-sm)' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--color-border-default)', backgroundColor: 'var(--color-bg-subtle)' }}>
                    <th style={{ padding: '10px 14px', textAlign: 'left' }}>Timestamp</th>
                    <th style={{ padding: '10px 14px', textAlign: 'left' }}>Error Code</th>
                    <th style={{ padding: '10px 14px', textAlign: 'left' }}>Component</th>
                    <th style={{ padding: '10px 14px', textAlign: 'left' }}>Message</th>
                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {errors.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ padding: '24px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                        Zero error events logged in the last 24 hours. Agent is operating nominally.
                      </td>
                    </tr>
                  ) : (
                    errors.map((err) => (
                      <tr key={err.id} style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
                        <td style={{ padding: '10px 14px', color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
                          {new Date(err.sourceTimestampUtc).toLocaleString()}
                        </td>
                        <td style={{ padding: '10px 14px' }}>
                          <code style={{ color: 'var(--color-danger)', fontWeight: 600 }}>{err.errorCode}</code>
                        </td>
                        <td style={{ padding: '10px 14px', fontWeight: 500 }}>{err.component}</td>
                        <td style={{ padding: '10px 14px', color: 'var(--color-text-secondary)' }}>{err.message}</td>
                        <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                          {err.traceId && (
                            <button
                              type="button"
                              onClick={() => handleOpenTrace(err.traceId!)}
                              className="btn btn-primary btn-sm"
                              style={{ fontSize: '11px', padding: '2px 8px' }}
                            >
                              Trace Waterfall →
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 6: Audit Log */}
      {activeTab === 'audit' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div className="table-container">
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--font-size-sm)' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border-default)', backgroundColor: 'var(--color-bg-subtle)' }}>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>Timestamp</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>Actor</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>Action</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left' }}>Audit Details</th>
                </tr>
              </thead>
              <tbody>
                {agentAudits.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ padding: '24px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                      No governance audit events recorded for this agent yet.
                    </td>
                  </tr>
                ) : (
                  agentAudits.map((a) => (
                    <tr key={a.id} style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
                      <td style={{ padding: '10px 14px', color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
                        {new Date(a.timestampUtc).toLocaleString()}
                      </td>
                      <td style={{ padding: '10px 14px', fontWeight: 600 }}>{a.actorPrincipalName}</td>
                      <td style={{ padding: '10px 14px' }}>
                        <span
                          style={{
                            padding: '2px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 700,
                            backgroundColor:
                              a.action.includes('TRANSFERRED')
                                ? 'rgba(0, 120, 212, 0.12)'
                                : a.action.includes('REVOKE')
                                ? 'rgba(220, 53, 69, 0.12)'
                                : 'rgba(40, 167, 69, 0.12)',
                            color:
                              a.action.includes('TRANSFERRED')
                                ? 'var(--color-primary)'
                                : a.action.includes('REVOKE')
                                ? 'var(--color-danger)'
                                : 'var(--color-success)',
                          }}
                        >
                          {a.action}
                        </span>
                      </td>
                      <td style={{ padding: '10px 14px', fontSize: '11px', fontFamily: 'monospace', color: 'var(--color-text-muted)' }}>
                        {a.metadataJson}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Share Modal */}
      <Modal
        isOpen={isShareModalOpen}
        title={`Grant Access: ${agent.displayName}`}
        onClose={() => setIsShareModalOpen(false)}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div>
            <label style={{ display: 'block', fontSize: 'var(--font-size-sm)', fontWeight: 600, marginBottom: '6px' }}>
              Principal Type
            </label>
            <select
              value={sharePrincipalType}
              onChange={(e) => {
                setSharePrincipalType(e.target.value as PrincipalType);
                setSharePrincipalId('');
              }}
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border-default)',
                fontSize: 'var(--font-size-sm)',
              }}
            >
              <option value="EntraGroup">Entra Security Group</option>
              <option value="User">Individual Employee</option>
              <option value="Department">Department-Wide</option>
              <option value="OrganizationWide">Organization-Wide (All Staff)</option>
            </select>
          </div>

          {sharePrincipalType === 'User' && (
            <div>
              <label style={{ display: 'block', fontSize: 'var(--font-size-sm)', fontWeight: 600, marginBottom: '6px' }}>
                Select Employee
              </label>
              <select
                value={sharePrincipalId}
                onChange={(e) => setSharePrincipalId(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--color-border-default)',
                  fontSize: 'var(--font-size-sm)',
                }}
              >
                <option value="">-- Choose employee --</option>
                {mockUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.displayName} ({u.email}) - {u.jobTitle}
                  </option>
                ))}
              </select>
            </div>
          )}

          {sharePrincipalType === 'EntraGroup' && (
            <div>
              <label style={{ display: 'block', fontSize: 'var(--font-size-sm)', fontWeight: 600, marginBottom: '6px' }}>
                Select Entra Security Group
              </label>
              <select
                value={sharePrincipalId}
                onChange={(e) => setSharePrincipalId(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--color-border-default)',
                  fontSize: 'var(--font-size-sm)',
                }}
              >
                <option value="">-- Choose security group --</option>
                {mockEntraGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.displayName} ({g.mailNickname})
                  </option>
                ))}
              </select>
            </div>
          )}

          {sharePrincipalType === 'Department' && (
            <div>
              <label style={{ display: 'block', fontSize: 'var(--font-size-sm)', fontWeight: 600, marginBottom: '6px' }}>
                Select Department Scope
              </label>
              <select
                value={sharePrincipalId}
                onChange={(e) => setSharePrincipalId(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--color-border-default)',
                  fontSize: 'var(--font-size-sm)',
                }}
              >
                <option value="">-- Choose department --</option>
                {mockDepartments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: 'var(--font-size-sm)', fontWeight: 600, marginBottom: '6px' }}>
              Permission Level
            </label>
            <select
              value={sharePermissionLevel}
              onChange={(e) => setSharePermissionLevel(e.target.value as PermissionLevel)}
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border-default)',
                fontSize: 'var(--font-size-sm)',
              }}
            >
              <option value="User">USE - User (Can converse, invoke runtime tools, view own sessions)</option>
              <option value="Contributor">EDIT - Contributor (Can configure topics, test, and tune prompts)</option>
              <option value="CoOwner">MANAGE - Co-Owner (Full administrative rights, share & revoke access)</option>
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 'var(--font-size-sm)', fontWeight: 600, marginBottom: '6px' }}>
              Access Expiration (Optional)
            </label>
            <input
              type="datetime-local"
              value={shareExpiresAt}
              onChange={(e) => setShareExpiresAt(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border-default)',
                fontSize: 'var(--font-size-sm)',
              }}
            />
            <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '4px', display: 'block' }}>
              Leave blank for standard permanent grant until revoked by governance policy.
            </span>
          </div>

          <div
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'rgba(0, 120, 212, 0.06)',
              border: '1px solid rgba(0, 120, 212, 0.15)',
              fontSize: 'var(--font-size-xs)',
              color: 'var(--color-text-secondary)',
              lineHeight: 1.4,
            }}
          >
            <strong>Governance Note:</strong> This access grant will be evaluated authoritative against internal Entra ID
            token validation. An immutable <code>AGENT_SHARED</code> audit event will be recorded with actor identity,
            permission level, and timestamp.
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-4)' }}>
            <button className="btn btn-secondary" onClick={() => setIsShareModalOpen(false)}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={handleCreateShare}>
              Confirm Grant & Log Audit
            </button>
          </div>
        </div>
      </Modal>

      {/* Access Revocation Modal */}
      <Modal
        isOpen={!!revokeTargetShare}
        title={`Revoke Access: ${revokeTargetShare?.principalDisplayName}`}
        onClose={() => setRevokeTargetShare(null)}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div
            style={{
              padding: '12px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'rgba(220, 53, 69, 0.08)',
              border: '1px solid rgba(220, 53, 69, 0.25)',
              fontSize: 'var(--font-size-xs)',
              color: 'var(--color-danger)',
              lineHeight: 1.5,
            }}
          >
            <strong>Warning:</strong> Revoking this grant will immediately invalidate access for{' '}
            <strong>{revokeTargetShare?.principalDisplayName}</strong> ({revokeTargetShare?.principalType}) across all
            Copilot Studio runtime channels and conversational integrations.
          </div>

          <div>
            <div style={{ fontSize: 'var(--font-size-sm)', marginBottom: '8px' }}>
              <span style={{ color: 'var(--color-text-muted)' }}>Target Principal:</span>{' '}
              <strong>{revokeTargetShare?.principalDisplayName}</strong> (<code>{revokeTargetShare?.principalId}</code>)
            </div>
            <div style={{ fontSize: 'var(--font-size-sm)', marginBottom: '12px' }}>
              <span style={{ color: 'var(--color-text-muted)' }}>Current Permission:</span>{' '}
              <span className="badge badge-internal">{revokeTargetShare?.permissionLevel}</span>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 'var(--font-size-sm)', fontWeight: 600, marginBottom: '6px' }}>
              Revocation Justification / Reason <span style={{ color: 'var(--color-danger)' }}>*</span>
            </label>
            <textarea
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="e.g., Role reassignment, project completion, or security policy compliance..."
              rows={3}
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border-default)',
                fontSize: 'var(--font-size-sm)',
                resize: 'vertical',
              }}
            />
            <div style={{ display: 'flex', gap: '6px', marginTop: '6px', flexWrap: 'wrap' }}>
              {[
                'Role reassignment',
                'Quarterly compliance review',
                'Project completed',
                'Security rotation policy',
              ].map((reasonPreset) => (
                <button
                  key={reasonPreset}
                  type="button"
                  onClick={() => setRevokeReason(reasonPreset)}
                  style={{
                    fontSize: '11px',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    background: 'var(--color-bg-inset)',
                    border: '1px solid var(--color-border-subtle)',
                    cursor: 'pointer',
                    color: 'var(--color-text-secondary)',
                  }}
                >
                  + {reasonPreset}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-4)' }}>
            <button className="btn btn-secondary" onClick={() => setRevokeTargetShare(null)} disabled={isRevoking}>
              Cancel
            </button>
            <button
              className="btn btn-danger"
              onClick={handleConfirmRevoke}
              disabled={isRevoking || !revokeReason.trim()}
              style={{
                backgroundColor: 'var(--color-danger)',
                color: '#fff',
                border: 'none',
                padding: '8px 16px',
                borderRadius: 'var(--radius-md)',
                fontWeight: 600,
                cursor: !revokeReason.trim() ? 'not-allowed' : 'pointer',
                opacity: !revokeReason.trim() ? 0.6 : 1,
              }}
            >
              {isRevoking ? 'Revoking Access...' : 'Confirm Revocation & Audit'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Ownership Transfer Modal */}
      <Modal
        isOpen={isTransferModalOpen}
        title={`Transfer Primary Ownership: ${agent.displayName}`}
        onClose={() => setIsTransferModalOpen(false)}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div
            style={{
              padding: '12px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'rgba(0, 120, 212, 0.08)',
              border: '1px solid rgba(0, 120, 212, 0.2)',
              fontSize: 'var(--font-size-xs)',
              color: 'var(--color-text-secondary)',
              lineHeight: 1.5,
            }}
          >
            <strong>Ownership Invariant:</strong> Reassigning primary ownership updates the current operational
            owner responsible for this agent. The original creator identity (
            <strong>{agent.creatorName}</strong>) remains permanently immutable for audit compliance. An immutable
            audit event will be recorded.
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 'var(--font-size-sm)', fontWeight: 600, marginBottom: '6px' }}>
              New Primary Owner
            </label>
            <select
              value={transferTargetUserId}
              onChange={(e) => setTransferTargetUserId(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border-default)',
                fontSize: 'var(--font-size-sm)',
              }}
            >
              <option value="">-- Select new primary owner --</option>
              {mockUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.displayName} ({u.email}) - {u.jobTitle}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 'var(--font-size-sm)', fontWeight: 600, marginBottom: '6px' }}>
              Transfer Justification / Business Reason
            </label>
            <textarea
              placeholder="Specify the operational or organizational justification for this ownership change..."
              value={transferJustification}
              onChange={(e) => setTransferJustification(e.target.value)}
              rows={3}
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border-default)',
                fontSize: 'var(--font-size-sm)',
                resize: 'vertical',
              }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-4)' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsTransferModalOpen(false)}
              disabled={isTransferring}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleTransferOwnership}
              disabled={isTransferring || !transferTargetUserId}
            >
              {isTransferring ? 'Transferring...' : 'Confirm Ownership Transfer'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Deep Investigation Trace Waterfall Modal */}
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
                {activeTrace.events.map((evt, idx) => {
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

