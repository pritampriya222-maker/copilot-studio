'use client';

import React, { useState, useEffect } from 'react';
import { StatusBadge } from '../../../components/StatusBadge';
import { PageHeader } from '../../../components/PageHeader';
import { StatTile } from '../../../components/StatTile';
import { Icons } from '../../../components/icons';
import { apiClient } from '../../../lib/api-client';
import { IntegrationSource, SyncJob } from '../../../types';

export default function ConnectorsPage() {
  const [sources, setSources] = useState<IntegrationSource[]>([]);
  const [jobs, setJobs] = useState<SyncJob[]>([]);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      const [sourceData, jobData] = await Promise.all([
        apiClient.getIntegrationSources(),
        apiClient.getSyncJobs(),
      ]);
      setSources(sourceData);
      setJobs(jobData);
    }
    loadData().catch(() => undefined);
  }, []);

  const enabledCount = sources.filter((s) => s.isEnabled).length;
  const healthyCount = sources.filter((s) => s.lastSyncStatus === 'Healthy').length;
  const totalProcessed = jobs.reduce((sum, j) => sum + (j.itemsProcessed || 0), 0);

  const handleSyncNow = async (sourceId: string) => {
    setSyncingId(sourceId);
    try {
      const newJob = await apiClient.triggerManualSync(sourceId);
      setJobs([newJob, ...jobs]);
      // Update sources
      const updatedSources = await apiClient.getIntegrationSources();
      setSources(updatedSources);
      alert('Manual sync job completed successfully.');
    } finally {
      setSyncingId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <PageHeader
        eyebrow="Platform Settings"
        title="Integration Connectors & Sync Status"
        description="External provider interfaces connecting our platform to Microsoft Entra ID, Dataverse, and Azure Monitor."
      />

      <div className="stat-grid stagger">
        <StatTile
          label="Registered Connectors"
          value={sources.length}
          subtext="provider adaptors"
          icon={<Icons.Integrations size={16} />}
          accent="var(--accent-blue)"
        />
        <StatTile
          label="Enabled"
          value={enabledCount}
          subtext="actively synchronizing"
          icon={<Icons.Check size={16} />}
          accent="var(--accent-emerald)"
        />
        <StatTile
          label="Healthy"
          value={healthyCount}
          subtext="last sync succeeded"
          icon={<Icons.Shield size={16} />}
          accent="var(--accent-teal)"
        />
        <StatTile
          label="Records Processed"
          value={totalProcessed.toLocaleString()}
          subtext="across all sync jobs"
          icon={<Icons.Database size={16} />}
          accent="var(--accent-violet)"
        />
      </div>

      {/* Provider Connector Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 'var(--space-4)' }}>
        {sources.map((source) => (
          <div
            key={source.id}
            style={{
              backgroundColor: 'var(--color-bg-surface)',
              border: '1px solid var(--color-border-subtle)',
              borderRadius: 'var(--radius-lg)',
              padding: 'var(--space-5)',
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-3)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 'var(--font-size-md)', fontWeight: 600 }}>{source.displayName}</div>
                <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: 2 }}>
                  Provider: <code>{source.providerType}</code>
                </div>
              </div>
              <StatusBadge status={source.lastSyncStatus} />
            </div>

            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', fontFamily: 'var(--font-family-mono)', backgroundColor: 'var(--color-bg-subtle)', padding: 'var(--space-2)', borderRadius: 'var(--radius-sm)' }}>
              {source.endpointConfigurationJson}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 'var(--space-2)' }}>
              <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                Last Sync: {source.lastSuccessfulSyncUtc ? new Date(source.lastSuccessfulSyncUtc).toLocaleTimeString() : 'Never'}
              </div>
              <button
                className="btn btn-primary btn-sm"
                disabled={syncingId === source.id || !source.isEnabled}
                onClick={() => handleSyncNow(source.id)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <Icons.Refresh size={14} />
                <span>{syncingId === source.id ? 'Syncing...' : 'Sync Now'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Sync Jobs Table */}
      <div className="table-container">
        <div style={{ padding: 'var(--space-4)', borderBottom: '1px solid var(--color-border-subtle)' }}>
          <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, margin: 0 }}>
            Sync Execution History
          </h3>
        </div>

        <table className="data-table">
          <thead>
            <tr>
              <th>Job Type</th>
              <th>Connector Source</th>
              <th>Started (UTC)</th>
              <th>Status</th>
              <th>Processed</th>
              <th>Created</th>
              <th>Updated</th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((job) => (
              <tr key={job.id}>
                <td>
                  <strong>{job.jobType}</strong>
                </td>
                <td>{job.sourceName}</td>
                <td>
                  <span style={{ fontSize: 'var(--font-size-xs)' }}>
                    {new Date(job.startedAtUtc).toLocaleTimeString()}
                  </span>
                </td>
                <td>
                  <StatusBadge status={job.status} />
                </td>
                <td>{job.itemsProcessed}</td>
                <td>+{job.itemsCreated}</td>
                <td>{job.itemsUpdated}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
