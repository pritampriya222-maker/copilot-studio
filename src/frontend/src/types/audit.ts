export type AuditAction = 
  | 'USER_LOGIN'
  | 'AGENT_CREATED'
  | 'AGENT_UPDATED'
  | 'AGENT_DELETED'
  | 'AGENT_PUBLISHED'
  | 'AGENT_SHARED'
  | 'AGENT_ACCESS_REVOKED'
  | 'AGENT_OWNER_CHANGED'
  | 'AGENT_PERMISSION_CHANGED'
  | 'RBAC_ROLE_CREATED'
  | 'RBAC_ROLE_UPDATED'
  | 'RBAC_ROLE_ASSIGNED'
  | 'RBAC_ROLE_REVOKED'
  | 'TRANSCRIPT_VIEWED'
  | 'AGENT_ACCESSED'
  | 'ADMIN_CONFIGURATION_CHANGED'
  | string;

export interface AuditEvent {
  id: string;
  timestampUtc: string;
  actorUserId?: string;
  actorPrincipalName: string;
  actorDisplayName?: string;
  actorType?: 'User' | 'Admin' | 'Auditor' | 'ServicePrincipal' | 'System' | string;
  actorIpAddress: string;
  action: AuditAction;
  resource: string;
  resourceId: string;
  externalResourceId?: string;
  target?: string;
  source?: string;
  correlationId?: string;
  severity?: 'Information' | 'Warning' | 'Critical' | string;
  agentId?: string;
  agentName?: string;
  metadataJson: string;
  metadata?: Record<string, string>;
}

export interface AuditFilterParams {
  searchTerm?: string;
  timeRange?: '24h' | '7d' | '30d' | '90d' | 'custom' | string;
  startDateUtc?: string;
  endDateUtc?: string;
  actor?: string;
  action?: string;
  resource?: string;
  agentId?: string;
  severity?: string;
  pageNumber?: number;
  pageSize?: number;
}

export interface TopActionSummary {
  action: string;
  count: number;
  sharePercentage: number;
}

export interface TopActorSummary {
  actorPrincipalName: string;
  actorDisplayName: string;
  actorType: string;
  eventCount: number;
}

export interface AuditOverview {
  totalEvents: number;
  criticalEventsCount: number;
  warningEventsCount: number;
  events24hCount: number;
  uniqueActorsCount: number;
  topActions: TopActionSummary[];
  topActors: TopActorSummary[];
}

export type ProviderType = 
  | 'MockEnterpriseSimulator'
  | 'MicrosoftEntraId'
  | 'CopilotStudioDataverse'
  | 'AzureAppInsights'
  | 'AzureMonitor'
  | 'MicrosoftPurview';

export type SyncStatusType = 'Healthy' | 'Degraded' | 'Failed' | 'NeverRun';
export type JobStatusType = 'Running' | 'Completed' | 'Failed' | 'Cancelled';

export interface IntegrationSource {
  id: string;
  providerType: ProviderType;
  displayName: string;
  isEnabled: boolean;
  endpointConfigurationJson: string;
  lastSuccessfulSyncUtc?: string;
  lastSyncStatus: SyncStatusType;
}

export interface SyncJob {
  id: string;
  integrationSourceId: string;
  sourceName?: string;
  jobType: string;
  watermarkTimestampUtc?: string;
  startedAtUtc: string;
  completedAtUtc?: string;
  status: JobStatusType;
  itemsProcessed: number;
  itemsCreated: number;
  itemsUpdated: number;
  itemsUnchanged: number;
  errorMessage?: string;
}
