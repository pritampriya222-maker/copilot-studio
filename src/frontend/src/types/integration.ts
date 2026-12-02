export interface ProviderMetadata {
  providerKey: string;
  displayName: string;
  microsoftProduct: string;
  mode: string;
  status: 'Healthy' | 'Degraded' | 'Unavailable' | string;
  endpoint: string;
  requiredPermissions: string;
  refreshModel: string;
  lastSyncTimeUtc: string | null;
  /** Mean completed sync-job duration in ms; null when no sync has completed. */
  latencyMs: number | null;
  externalRecordsCount: number;
  lastErrorMessage?: string | null;
}

export interface EcosystemIntegrationHealth {
  overallStatus: 'Healthy' | 'Degraded' | 'ActionRequired' | string;
  providerMode: 'mock' | 'live' | string;
  connectedProvidersCount: number;
  totalProvidersCount: number;
  syncSuccessRatePercent: number | null;
  averageLatencyMs: number | null;
  dataFreshnessLagSeconds: number | null;
  evaluatedAtUtc: string;
  providers: ProviderMetadata[];
}

export interface SyncResult {
  providerKey: string;
  syncJobId: string;
  status: 'Completed' | 'Failed' | string;
  itemsProcessed: number;
  itemsCreated: number;
  itemsUpdated: number;
  itemsUnchanged: number;
  durationSeconds: number;
  completedAtUtc: string;
  errorMessage?: string | null;
}

export interface SyncJobHistoryItem {
  id: string;
  integrationSourceId: string;
  integrationSource?: {
    displayName: string;
    providerType: string;
  };
  jobType: string;
  watermarkTimestampUtc?: string | null;
  startedAtUtc: string;
  completedAtUtc?: string | null;
  status: 'Running' | 'Completed' | 'Failed' | 'Cancelled' | string;
  itemsProcessed: number;
  itemsCreated: number;
  itemsUpdated: number;
  itemsUnchanged: number;
  errorMessage?: string | null;
}
