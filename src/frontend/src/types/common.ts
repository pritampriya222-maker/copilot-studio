export interface PaginationParams {
  pageNumber?: number;
  pageSize?: number;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
  searchTerm?: string;
}

export interface PagedResult<T> {
  items: T[];
  pageNumber: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface HealthStatus {
  status: string;
  timestampUtc: string;
  version: string;
  environment: string;
  mockMode: boolean;
  databaseLatencyMs?: number;
  database: {
    healthy: boolean;
    provider: string;
  };
  components: {
    identityProvider: string;
    agentCatalogProvider: string;
    telemetryProvider: string;
    auditProvider: string;
  };
}

export interface AgentUsageSummary {
  agentId: string;
  activeSessions24h: number;
  uniqueUsers24h: number;
  averageLatencyMs: number;
  p95LatencyMs: number;
  errorRatePercentage: number;
  totalTokensUsed24h: number;
  estimatedSpendUsd: number;
  recentSnapshots: Array<{
    timestampUtc: string;
    activeUsers: number;
    totalConversations: number;
    averageLatencyMs: number;
    p95LatencyMs: number;
    errorRatePercentage: number;
    totalTokensUsed: number;
  }>;
}

export interface AgentOwnerInfo {
  userId: string;
  displayName: string;
  email: string;
  ownershipType: string;
}

export interface AgentDetailInfo {
  id: string;
  externalIdentifier: string;
  sourceSystem: string;
  displayName: string;
  description: string;
  publicationStatus: string;
  dataClassification: string;
  sharingPolicy: string;
  externalVersion: string;
  changeHash: string;
  sourceTimestampUtc: string;
  ingestedAtUtc: string;
  lastSyncedAtUtc: string;
  environmentId: string;
  environmentName: string;
  region: string;
  owners: AgentOwnerInfo[];
  activeShares: any[];
}
