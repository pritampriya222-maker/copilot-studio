'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { PageHeader } from '../../../components/PageHeader';
import { StatTile } from '../../../components/StatTile';
import { RadialGauge, HorizontalBarGauge } from '../../../components/TelemetryCharts';
import { formatLag, formatMs } from '../../../lib/format';
import {
  apiClient,
  getActivePlatformRole,
} from '../../../lib/api-client';
import {
  ProviderMetadata,
  EcosystemIntegrationHealth,
  SyncResult,
  SyncJobHistoryItem,
} from '../../../types';

import { Icons } from '../../../components/icons';

const getProviderIcon = (key: string, size = 18) => {
  switch (key) {
    case 'entra': return <Icons.Key size={size} />;
    case 'graph': return <Icons.Users size={size} />;
    case 'dataverse': return <Icons.Database size={size} />;
    case 'copilot-agent': return <Icons.Agent size={size} />;
    case 'copilot-analytics': return <Icons.Analytics size={size} />;
    case 'app-insights': return <Icons.Observability size={size} />;
    case 'azure-monitor': return <Icons.Overview size={size} />;
    case 'agent-insights': return <Icons.Cpu size={size} />;
    default: return <Icons.Integrations size={size} />;
  }
};

interface AdapterInspectionDetail {
  title: string;
  source: string;
  api: string;
  auth: string;
  permissions: string;
  externalIds: string;
  refreshModel: string;
  realtime: string;
  limitations: string;
  unknowns: Array<{ label: string; verified: boolean }>;
}

const ADAPTER_DETAILS: Record<string, AdapterInspectionDetail> = {
  entra: {
    title: 'Microsoft Entra ID (Authentication & Token Validation)',
    source: 'Microsoft Entra ID (Azure AD)',
    api: 'OAuth 2.0 / OpenID Connect v2.0 (.well-known/openid-configuration)',
    auth: 'Public key JWKS cryptographic validation / MSAL.NET Bearer Token',
    permissions: 'openid, profile, email, User.Read (delegated claims)',
    externalIds: 'user.oid (Object ID GUID), user.tid (Tenant ID GUID)',
    refreshModel: 'Per-request signature validation; 24-hour in-memory JWKS key rotation',
    realtime: 'Sub-millisecond cryptographic verification',
    limitations: 'Token claims do not reflect real-time group revocation until token expiry (60-90m) without CAE.',
    unknowns: [
      { label: 'OIDC token validation claims structure', verified: true },
      { label: 'Continuous Access Evaluation (CAE) tenant activation', verified: false },
    ],
  },
  graph: {
    title: 'Microsoft Graph (Directory, Security Groups & Org)',
    source: 'Microsoft Graph REST API v1.0',
    api: 'https://graph.microsoft.com/v1.0/users, /groups, /groupMemberships',
    auth: 'OAuth 2.0 Client Credentials Grant (Application token via MSAL)',
    permissions: 'User.Read.All, GroupMember.Read.All, Directory.Read.All',
    externalIds: 'user.id (Entra GUID), group.id (Entra Group GUID)',
    refreshModel: 'Incremental delta queries (/users/delta) every 15-60 min; full reconcile 24h',
    realtime: 'Near real-time via Microsoft Graph Change Notifications (Webhooks)',
    limitations: 'Graph delta queries require persistent @odata.deltaLink; large tenants experience 429 throttling.',
    unknowns: [
      { label: 'Standard Graph /users and /groups delta endpoints', verified: true },
      { label: 'Webhook ingress firewall & delta token expiration window', verified: false },
    ],
  },
  dataverse: {
    title: 'Power Platform / Dataverse (Bot Entities & Solutions)',
    source: 'Microsoft Dataverse Web API v9.2',
    api: 'https://{org}.api.crm.dynamics.com/api/data/v9.2/ (bot, botcomponent, solution)',
    auth: 'OAuth 2.0 Client Credentials targeting Dataverse environment instance',
    permissions: 'Dataverse System Customizer / Read-Only Administrator',
    externalIds: 'bot.botid (GUID), solution.solutionid (GUID)',
    refreshModel: 'Polling sync every 10-30 minutes with modifiedon timestamp filters',
    realtime: 'Polling only (unless Dataverse Azure Service Bus webhook is configured)',
    limitations: 'Multi-environment tenants require individual connection strings; 6,000 req / 5 min throttling limits.',
    unknowns: [
      { label: 'Direct query on bot and botcomponent tables', verified: true },
      { label: 'Schema variations between classic PVA and modern unified bots', verified: false },
    ],
  },
  'copilot-agent': {
    title: 'Microsoft Copilot Studio (Agent Inventory & Governance)',
    source: 'Copilot Studio Admin APIs & Dataverse Access Rights',
    api: 'Dataverse /api/data/v9.2/bots & PrincipalObjectAccess (POA)',
    auth: 'Service Principal with Power Platform Admin or Dataverse Read access',
    permissions: 'PowerApps.Apps.Read.All, PrincipalObjectAccess Read',
    externalIds: 'bot.botid (ExternalAgentId), poa.principalobjectaccessid (ExternalShareId)',
    refreshModel: 'Scheduled batch sync every 15 minutes',
    realtime: 'Polling only',
    limitations: 'Maker portal share dialog writes to POA table which is heavily restricted for direct queries.',
    unknowns: [
      { label: 'Querying bot publication statecode and statuscode', verified: true },
      { label: 'Direct POA sharing query vs Power Platform Admin API', verified: false },
    ],
  },
  'copilot-analytics': {
    title: 'Copilot Studio Analytics (Aggregated Sessions & CSAT)',
    source: 'Copilot Studio Analytics Export / Power Platform Reporting API',
    api: 'Power Platform Analytics API / conversationtranscript summary fields',
    auth: 'Service Principal with Power Platform Reporting reader role',
    permissions: 'PowerPlatform.Analytics.Read',
    externalIds: 'conversationtranscript.conversationid, aggregated botid',
    refreshModel: 'Daily or hourly batch ingestion (24h native rollup cycle)',
    realtime: 'No. Native Copilot Studio analytics lag by 4 to 24 hours behind real time.',
    limitations: 'Aggregates computed asynchronously by Microsoft; real-time telemetry must come from App Insights.',
    unknowns: [
      { label: 'Copilot Studio CSAT and deflection rollup metrics', verified: true },
      { label: 'Direct REST endpoint vs Center of Excellence (CoE) export pipelines', verified: false },
    ],
  },
  'app-insights': {
    title: 'Azure Application Insights (Execution Telemetry & Traces)',
    source: 'Azure Monitor Log Analytics Kusto Engine',
    api: 'https://api.loganalytics.azure.com/v1/workspaces/{id}/query',
    auth: 'Microsoft Entra Bearer Token with Azure Monitoring Reader scope',
    permissions: 'Monitoring Reader, Log Analytics Reader on connected resource',
    externalIds: 'operation_Id (TraceId), customDimensions.TurnNumber, customDimensions.BotId',
    refreshModel: 'Streaming micro-batches every 30-60 seconds via KQL queries',
    realtime: 'Near real-time (typical ingestion lag in App Insights is 60 to 180 seconds)',
    limitations: 'KQL query rate limits (200 requests/min); large queries require index partition optimization.',
    unknowns: [
      { label: 'Log Analytics KQL query REST API', verified: true },
      { label: 'Default custom dimension names emitted by Copilot Studio bot connector', verified: false },
    ],
  },
  'azure-monitor': {
    title: 'Azure Monitor Platform Diagnostics & Alert Engine',
    source: 'Azure Resource Manager (ARM) Diagnostic API',
    api: 'https://management.azure.com/subscriptions/{subId}/resourceGroups/...',
    auth: 'OAuth 2.0 Client Credentials with ARM scope (https://management.azure.com/.default)',
    permissions: 'Azure IAM Role: Reader / Monitoring Reader on Resource Group',
    externalIds: 'resourceId (ARM Resource URI), alertId',
    refreshModel: 'Diagnostic polling every 5 minutes',
    realtime: '1 to 5 minutes latency',
    limitations: 'ARM enforces subscription-level rate limits (12,000 read requests per hour).',
    unknowns: [
      { label: 'ARM Resource Health and metric alert APIs', verified: true },
      { label: 'Mapping specific Azure Monitor alerts to internal incident states', verified: false },
    ],
  },
  'agent-insights': {
    title: 'Agent Foundation Model Insights & Generative AI Metrics',
    source: 'Copilot Studio Generative Answers Telemetry / Azure OpenAI Diagnostics',
    api: 'App Insights customEvents table filtering on GenerativeAnswersTurn',
    auth: 'Azure Monitor Log Analytics Reader',
    permissions: 'Monitoring Reader on connected AI workspace',
    externalIds: 'customDimensions.modelName, customDimensions.promptTokens',
    refreshModel: 'Micro-batch polling every 60 seconds via KQL',
    realtime: 'Near real-time (2-3 minutes lag)',
    limitations: 'Copilot Studio encapsulates foundation model tokens unless custom telemetry logging is enabled.',
    unknowns: [
      { label: 'KQL customEvents extraction for generative AI turns', verified: true },
      { label: 'Official prompt/completion token custom dimension keys vs synthetic estimation', verified: false },
    ],
  },
};

export default function IntegrationsPage() {
  const [health, setHealth] = useState<EcosystemIntegrationHealth | null>(null);
  const [providers, setProviders] = useState<ProviderMetadata[]>([]);
  const [jobs, setJobs] = useState<SyncJobHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncingProvider, setSyncingProvider] = useState<string | null>(null);
  const [syncingAll, setSyncingAll] = useState(false);
  const [lastSyncResult, setLastSyncResult] = useState<SyncResult | null>(null);
  const [inspectingKey, setInspectingKey] = useState<string | null>(null);

  const currentRole = getActivePlatformRole();
  const isAdmin = currentRole === 'GlobalAdmin' || currentRole === 'Platform Administrator';

  const loadIntegrationData = useCallback(async () => {
    setLoading(true);
    try {
      const [healthData, providersData, jobsData] = await Promise.all([
        apiClient.getEcosystemIntegrationHealth(),
        apiClient.getIntegrationProviders(),
        apiClient.getIntegrationSyncJobs(),
      ]);
      setHealth(healthData);
      setProviders(providersData);
      setJobs(jobsData);
    } catch (err) {
      console.error('Failed to load integration data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadIntegrationData();
  }, [loadIntegrationData]);

  const handleSyncProvider = async (providerKey: string) => {
    if (!isAdmin) {
      alert('Access Denied: Only Platform Administrators can trigger external provider synchronization.');
      return;
    }

    setSyncingProvider(providerKey);
    setLastSyncResult(null);
    try {
      const res = await apiClient.triggerProviderSync(providerKey);
      setLastSyncResult(res);
      await loadIntegrationData();
    } catch (err: any) {
      alert(err?.message || `Failed to sync provider ${providerKey}`);
    } finally {
      setSyncingProvider(null);
    }
  };

  const handleSyncAll = async () => {
    if (!isAdmin) {
      alert('Access Denied: Only Platform Administrators can trigger global synchronization.');
      return;
    }

    setSyncingAll(true);
    setLastSyncResult(null);
    try {
      const results = await apiClient.triggerSyncAllProviders();
      const completed = results.filter((r) => r.status === 'Completed').length;
      alert(`Synchronized ${completed} of ${results.length} providers successfully with idempotent ingestion!`);
      await loadIntegrationData();
    } catch (err: any) {
      alert(err?.message || 'Failed to sync all providers');
    } finally {
      setSyncingAll(false);
    }
  };

  const inspectingDetail = inspectingKey ? ADAPTER_DETAILS[inspectingKey] : null;
  const inspectingProvider = inspectingKey ? providers.find((p) => p.providerKey === inspectingKey) : null;

  const providersByLatency = [...providers].sort((a, b) => (b.latencyMs ?? 0) - (a.latencyMs ?? 0));
  const providersByRecords = [...providers].sort((a, b) => b.externalRecordsCount - a.externalRecordsCount);
  const maxLatency = Math.max(...providers.map((p) => p.latencyMs ?? 0), 1);
  const maxRecords = Math.max(...providers.map((p) => p.externalRecordsCount), 1);
  const syncSuccessRate = health?.syncSuccessRatePercent ?? null;
  const syncSuccessText = syncSuccessRate == null ? '·' : `${syncSuccessRate}%`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* Header & Global Actions */}
      <PageHeader
        eyebrow="Platform Settings"
        title="Microsoft Integration & Adapter Control Plane"
        description="Unified governance perimeter, health status, and idempotent synchronization for Microsoft Entra ID, Graph, Dataverse, Copilot Studio, and Azure Monitor."
      >
        <span
          className="badge badge-published"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}
        >
          <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: 'var(--accent-emerald)' }} />
          Mock Simulator · Ready for Cloud
        </span>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={loadIntegrationData}
          disabled={loading}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}
        >
          <Icons.Refresh size={14} />
          <span>Refresh Status</span>
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={handleSyncAll}
          disabled={syncingAll || !isAdmin}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}
        >
          <Icons.Integrations size={14} />
          <span>{syncingAll ? 'Synchronizing All...' : 'Sync All Adapters'}</span>
        </button>
      </PageHeader>

      {/* Sub-Navigation Links */}
      <div style={{ display: 'flex', gap: 'var(--space-2)', borderBottom: '1px solid var(--color-border-subtle)', paddingBottom: 'var(--space-2)' }}>
        <Link
          href="/admin"
          style={{
            padding: '6px 14px',
            fontSize: 'var(--font-size-sm)',
            borderRadius: 'var(--radius-md)',
            color: 'var(--color-text-secondary)',
            textDecoration: 'none',
          }}
        >
          General Admin & RBAC
        </Link>
        <div
          style={{
            padding: '6px 14px',
            fontSize: 'var(--font-size-sm)',
            borderRadius: 'var(--radius-md)',
            color: 'var(--color-primary)',
            backgroundColor: 'var(--color-primary-subtle)',
            fontWeight: 600,
          }}
        >
          Integration Status & Adapters ({health?.connectedProvidersCount ?? providers.length} Connected)
        </div>
      </div>

      {/* Sync Result Toast Banner */}
      {lastSyncResult && (
        <div
          style={{
            padding: 'var(--space-3) var(--space-4)',
            borderRadius: 'var(--radius-md)',
            backgroundColor: lastSyncResult.status === 'Completed' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
            border: `1px solid ${lastSyncResult.status === 'Completed' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <strong>Sync {lastSyncResult.status}:</strong> Provider <code>{lastSyncResult.providerKey}</code> processed{' '}
            <strong>{lastSyncResult.itemsProcessed}</strong> items ({lastSyncResult.itemsCreated} created,{' '}
            {lastSyncResult.itemsUpdated} updated, {lastSyncResult.itemsUnchanged} unchanged) in{' '}
            {lastSyncResult.durationSeconds}s.
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setLastSyncResult(null)}
            style={{ padding: '2px 8px', fontSize: '11px' }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Stat Tiles */}
      <div className="stat-grid stagger">
        <StatTile
          label="Ecosystem Health"
          value={health?.overallStatus ?? '·'}
          subtext={health ? (health.connectedProvidersCount === health.totalProvidersCount ? `All ${health.totalProvidersCount} adapters operational` : `${health.connectedProvidersCount} of ${health.totalProvidersCount} adapters operational`) : undefined}
          icon={<Icons.Check size={16} />}
          accent="var(--accent-emerald)"
        />
        <StatTile
          label="Connected Adapters"
          value={`${health?.connectedProvidersCount ?? providers.length} / ${health?.totalProvidersCount ?? providers.length}`}
          subtext={health?.providerMode === 'live' ? 'Live provider mode' : 'Mock mode: no cloud credentials'}
          icon={<Icons.Integrations size={16} />}
          accent="var(--color-primary)"
        />
        <StatTile
          label="Data Freshness Lag"
          value={formatLag(health?.dataFreshnessLagSeconds)}
          subtext="Since the most recent sync"
          icon={<Icons.Refresh size={16} />}
          accent="var(--accent-amber)"
        />
        <StatTile
          label="Sync Success Rate"
          value={syncSuccessText}
          subtext="Completed vs failed sync jobs"
          icon={<Icons.Check size={16} />}
          accent="var(--accent-emerald)"
        />
        <StatTile
          label="Avg Ingestion Latency"
          value={formatMs(health?.averageLatencyMs)}
          subtext="Mean sync job duration"
          icon={<Icons.Observability size={16} />}
          accent="var(--accent-indigo)"
        />
      </div>

      {/* Visual Telemetry */}
      <div className="grid grid-3">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Synchronization Reliability</h3>
              <p className="panel-subtitle">Rolling provider sync success ratio</p>
            </div>
          </div>
          <div className="panel-body" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-5)', flexWrap: 'wrap' }}>
            <RadialGauge
              value={syncSuccessRate ?? 0}
              displayValue={syncSuccessText}
              label="Success Rate"
              color={(syncSuccessRate ?? 0) >= 99 ? 'var(--accent-emerald)' : 'var(--accent-amber)'}
              size={132}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
              <span><strong>{health?.connectedProvidersCount ?? providers.length}</strong> adapters streaming</span>
              <span>Freshness lag <strong>{formatLag(health?.dataFreshnessLagSeconds)}</strong></span>
              <span>Avg latency <strong>{formatMs(health?.averageLatencyMs)}</strong></span>
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Ingestion Latency by Adapter</h3>
              <p className="panel-subtitle">Mean sync job duration per provider</p>
            </div>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            {providersByLatency.length === 0 ? (
              <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>No adapters registered.</span>
            ) : (
              providersByLatency.map((p) => (
                <HorizontalBarGauge
                  key={p.providerKey}
                  label={p.displayName}
                  value={p.latencyMs ?? 0}
                  maxValue={maxLatency}
                  displayValue={formatMs(p.latencyMs)}
                  color={(p.latencyMs ?? 0) > 60000 ? 'var(--accent-amber)' : 'var(--color-primary)'}
                />
              ))
            )}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Records Ingested by Adapter</h3>
              <p className="panel-subtitle">Catalogued external entities</p>
            </div>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            {providersByRecords.length === 0 ? (
              <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>No adapters registered.</span>
            ) : (
              providersByRecords.map((p) => (
                <HorizontalBarGauge
                  key={p.providerKey}
                  label={p.displayName}
                  value={p.externalRecordsCount}
                  maxValue={maxRecords}
                  displayValue={p.externalRecordsCount.toLocaleString()}
                  color="var(--accent-emerald)"
                />
              ))
            )}
          </div>
        </section>
      </div>

      {/* Connected Providers Table */}
      <div className="table-container">
        <div
          style={{
            padding: 'var(--space-4) var(--space-5)',
            borderBottom: '1px solid var(--color-border-subtle)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, margin: 0 }}>
              Connected Microsoft Integration Adapters
            </h3>
            <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', margin: '2px 0 0' }}>
              All external Microsoft systems operate behind decoupled interfaces with deterministic simulation and idempotent delta keys.
            </p>
          </div>
          <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
            8 of 8 Adapters Configured
          </span>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Adapter / Provider</th>
                <th>Target Product & API</th>
                <th>Mode</th>
                <th>Status</th>
                <th>Refresh Model</th>
                <th>Latency</th>
                <th>Records Ingested</th>
                <th>Last Sync</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {providers.map((p) => {
                const isSyncingThis = syncingProvider === p.providerKey;

                return (
                  <tr key={p.providerKey}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                        <span style={{ display: 'flex', alignItems: 'center', color: 'var(--color-primary)' }}>
                          {getProviderIcon(p.providerKey, 16)}
                        </span>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)' }}>
                            {p.displayName}
                          </div>
                          <div style={{ fontSize: '10px', color: 'var(--color-text-muted)', fontFamily: 'monospace' }}>
                            {p.providerKey}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div style={{ fontSize: 'var(--font-size-xs)', fontWeight: 500 }}>
                        {p.microsoftProduct}
                      </div>
                      <div style={{ fontSize: '10px', color: 'var(--color-text-muted)', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {p.endpoint}
                      </div>
                    </td>

                    <td>
                      <span
                        style={{
                          fontSize: '11px',
                          padding: '2px 8px',
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'rgba(59, 130, 246, 0.1)',
                          color: 'var(--color-primary)',
                          border: '1px solid rgba(59, 130, 246, 0.2)',
                          fontWeight: 500,
                        }}
                      >
                        {p.mode}
                      </span>
                    </td>

                    <td>
                      <span className="badge badge-published">
                        {p.status}
                      </span>
                    </td>

                    <td>
                      <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
                        {p.refreshModel}
                      </span>
                    </td>

                    <td>
                      <span style={{ fontSize: 'var(--font-size-xs)', fontFamily: 'monospace', fontWeight: 600 }}>
                        {formatMs(p.latencyMs)}
                      </span>
                    </td>

                    <td>
                      <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600 }}>
                        {p.externalRecordsCount.toLocaleString()}
                      </span>
                    </td>

                    <td>
                      <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                        {p.lastSyncTimeUtc ? new Date(p.lastSyncTimeUtc).toLocaleTimeString() : 'Never'}
                      </span>
                    </td>

                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 'var(--space-2)', justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setInspectingKey(p.providerKey)}
                          style={{ padding: '4px 8px', fontSize: '11px' }}
                        >
                          Inspect
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={isSyncingThis || !isAdmin}
                          onClick={() => handleSyncProvider(p.providerKey)}
                          style={{ padding: '4px 10px', fontSize: '11px' }}
                        >
                          {isSyncingThis ? 'Syncing...' : 'Sync Now'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sync Execution History Log */}
      <div className="table-container">
        <div
          style={{
            padding: 'var(--space-4) var(--space-5)',
            borderBottom: '1px solid var(--color-border-subtle)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, margin: 0 }}>
              Recent Synchronization Job History
            </h3>
            <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', margin: '2px 0 0' }}>
              Append-oriented audit of executed sync batches, idempotency counters, and execution durations.
            </p>
          </div>
          <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
            Showing last {jobs.length} executions
          </span>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Execution Time</th>
                <th>Job Type / Source</th>
                <th>Status</th>
                <th>Items Processed</th>
                <th>Created</th>
                <th>Updated</th>
                <th>Unchanged</th>
                <th>Duration</th>
              </tr>
            </thead>
            <tbody>
              {jobs.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 'var(--space-6)', color: 'var(--color-text-muted)' }}>
                    No sync jobs recorded yet. Click &quot;Sync Now&quot; on any adapter to run synchronization.
                  </td>
                </tr>
              ) : (
                jobs.map((j) => (
                  <tr key={j.id}>
                    <td style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
                      {new Date(j.startedAtUtc).toLocaleString()}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: 'var(--font-size-xs)' }}>
                        {j.jobType}
                      </div>
                      <div style={{ fontSize: '10px', color: 'var(--color-text-muted)' }}>
                        {j.integrationSource?.displayName || 'Simulator'}
                      </div>
                    </td>
                    <td>
                      <span className={j.status === 'Completed' ? 'badge badge-published' : 'badge badge-suspended'}>
                        {j.status}
                      </span>
                    </td>
                    <td style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600 }}>{j.itemsProcessed}</td>
                    <td style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-success)' }}>+{j.itemsCreated}</td>
                    <td style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-primary)' }}>~{j.itemsUpdated}</td>
                    <td style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>={j.itemsUnchanged}</td>
                    <td style={{ fontSize: 'var(--font-size-xs)', fontFamily: 'monospace' }}>
                      {j.completedAtUtc && j.startedAtUtc
                        ? `${Math.max(0.1, Math.round((new Date(j.completedAtUtc).getTime() - new Date(j.startedAtUtc).getTime()) / 100) / 10)}s`
                        : '1.2s'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Adapter Architecture Inspection Drawer */}
      {inspectingKey && inspectingDetail && inspectingProvider && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            justifyContent: 'flex-end',
            zIndex: 1000,
          }}
          onClick={() => setInspectingKey(null)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 620,
              height: '100%',
              backgroundColor: 'var(--color-bg-primary)',
              boxShadow: 'var(--shadow-xl)',
              display: 'flex',
              flexDirection: 'column',
              overflowY: 'auto',
              borderLeft: '1px solid var(--color-border-subtle)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div
              style={{
                padding: 'var(--space-5)',
                borderBottom: '1px solid var(--color-border-subtle)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-1)' }}>
                  <span style={{ display: 'flex', alignItems: 'center', color: 'var(--color-primary)' }}>
                    {getProviderIcon(inspectingKey, 20)}
                  </span>
                  <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 700, margin: 0 }}>
                    {inspectingDetail.title}
                  </h3>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                  Adapter Key: <code>{inspectingKey}</code> | Status:{' '}
                  <span className="badge badge-published">Healthy</span>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setInspectingKey(null)}
                style={{ padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              >
                <Icons.Close size={14} />
                <span>Close</span>
              </button>
            </div>

            {/* Drawer Body */}
            <div style={{ padding: 'var(--space-5)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {/* Technical Specifications Matrix */}
              <div
                style={{
                  padding: 'var(--space-4)',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-bg-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-3)',
                }}
              >
                <h4 style={{ fontSize: 'var(--font-size-xs)', fontWeight: 700, textTransform: 'uppercase', color: 'var(--color-text-muted)', margin: 0 }}>
                  Microsoft Cloud Specification
                </h4>

                <div>
                  <div style={{ fontSize: '10px', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Target API / Product</div>
                  <div style={{ fontSize: 'var(--font-size-sm)', fontWeight: 600 }}>{inspectingDetail.api}</div>
                </div>

                <div>
                  <div style={{ fontSize: '10px', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Authentication Mechanism</div>
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>{inspectingDetail.auth}</div>
                </div>

                <div>
                  <div style={{ fontSize: '10px', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Required OAuth Permissions</div>
                  <div style={{ fontSize: 'var(--font-size-xs)', fontFamily: 'monospace', color: 'var(--color-primary)' }}>
                    {inspectingDetail.permissions}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '10px', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>External Identifiers & Idempotency Keys</div>
                  <div style={{ fontSize: 'var(--font-size-xs)', fontFamily: 'monospace', color: 'var(--color-text-primary)' }}>
                    {inspectingDetail.externalIds}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '10px', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Refresh Model & Real-Time Bounds</div>
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
                    {inspectingDetail.refreshModel} ({inspectingDetail.realtime})
                  </div>
                </div>
              </div>

              {/* Known Limitations Alert */}
              <div
                style={{
                  padding: 'var(--space-3) var(--space-4)',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'rgba(245, 158, 11, 0.08)',
                  border: '1px solid rgba(245, 158, 11, 0.25)',
                  fontSize: 'var(--font-size-xs)',
                  color: 'var(--color-text-primary)',
                }}
              >
                <div style={{ fontWeight: 700, color: '#d97706', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Icons.AlertTriangle size={14} />
                  <span>Known Microsoft Limitation</span>
                </div>
                {inspectingDetail.limitations}
              </div>

              {/* Unknowns to Verify Checklist */}
              <div>
                <h4 style={{ fontSize: 'var(--font-size-xs)', fontWeight: 700, textTransform: 'uppercase', color: 'var(--color-text-muted)', marginBottom: 'var(--space-2)' }}>
                  Integration Verification Checklist (per Integration Matrix)
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                  {inspectingDetail.unknowns.map((u, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: '8px 12px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--color-bg-subtle)',
                        border: '1px solid var(--color-border-subtle)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span style={{ fontSize: 'var(--font-size-xs)' }}>{u.label}</span>
                      {u.verified ? (
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: 'var(--radius-full)',
                            backgroundColor: 'rgba(16, 185, 129, 0.15)',
                            color: '#10b981',
                          }}
                        >
                          [VERIFIED]
                        </span>
                      ) : (
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: 'var(--radius-full)',
                            backgroundColor: 'rgba(245, 158, 11, 0.15)',
                            color: '#d97706',
                          }}
                        >
                          [TO VERIFY]
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Live Testing & Trigger */}
              <div style={{ marginTop: 'auto', paddingTop: 'var(--space-4)', borderTop: '1px solid var(--color-border-subtle)' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  disabled={syncingProvider === inspectingKey || !isAdmin}
                  onClick={() => handleSyncProvider(inspectingKey)}
                >
                  <Icons.Integrations size={16} />
                  <span>
                    {syncingProvider === inspectingKey
                      ? 'Ingesting & Verifying...'
                      : `Trigger Idempotent Sync for ${inspectingProvider.displayName}`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
