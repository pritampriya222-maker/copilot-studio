import {
  Agent,
  AgentSummary,
  AgentDetail,
  AgentVersion,
  AgentFilterParams,
  TransferOwnershipRequest,
  Conversation,
  Transcript,
  ErrorEvent,
  AuditEvent,
  EcosystemKpiSummary,
  User,
  AgentShare,
  PrincipalType,
  PermissionLevel,
  IntegrationSource,
  SyncJob,
  PlatformRoleName,
  PaginationParams,
  PagedResult,
  HealthStatus,
  AgentDetailInfo,
  AgentUsageSummary,
  ObservabilityDashboard,
  TelemetryEvent,
  CorrelatedTrace,
  AgentTelemetrySummary,
  TelemetryFilterParams,
  ConversationFilterParams,
  AnalyticsTimeRangeParams,
  AnalyticsOverview,
  AgentAnalytics,
  UserAnalytics,
  ModelAnalytics,
  ToolAnalytics,
  ErrorAnalytics,
  AuditFilterParams,
  AuditOverview,
  ProviderMetadata,
  EcosystemIntegrationHealth,
  SyncResult,
  SyncJobHistoryItem,
} from '../types';
import {
  mockAgents,
  mockConversations,
  mockConversationMessages,
  mockConversationTranscripts,
  mockTranscript,
  mockErrorEvents,
  mockAuditEvents,
  mockEcosystemKpis,
  mockUsers,
  mockAgentShares,
  mockIntegrationSources,
  mockSyncJobs,
  mockObservabilityDashboard,
  mockAnalyticsOverview,
} from './mock-data';

// Same-origin by default: next.config.ts rewrites /api/* to the backend, so the site also works
// when opened from another device (where "localhost" would be that device itself).
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

// Current simulated user persona state (saved in localStorage if in browser)
let activeUser: User = mockUsers[0]; // Sarah Connor (GlobalAdmin) by default

export function getActiveUser(): User {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('contoso_active_user_id');
    if (saved) {
      const found = mockUsers.find((u) => u.id === saved);
      if (found) return found;
    }
  }
  return activeUser;
}

export function setActiveUser(user: User): void {
  activeUser = user;
  if (typeof window !== 'undefined') {
    localStorage.setItem('contoso_active_user_id', user.id);
    window.dispatchEvent(new Event('user-persona-changed'));
  }
}

export function getActivePlatformRole(): PlatformRoleName {
  const user = getActiveUser();
  if (user.userPrincipalName.includes('sarah.connor')) return 'Platform Administrator';
  if (user.userPrincipalName.includes('alex.johnson')) return 'Agent Administrator';
  if (user.userPrincipalName.includes('david.miller')) return 'Agent Owner';
  if (user.userPrincipalName.includes('elena.rostova')) return 'Auditor';
  return 'Agent User';
}

// In-memory request cache for fast navigation
const memoryCache = new Map<string, { timestamp: number; data: any }>();
const CACHE_TTL_MS = 15000; // 15 seconds

export function clearApiCache(): void {
  memoryCache.clear();
}

class ApiClient {
  private async request<T>(endpoint: string, options: RequestInit = {}, useCache = true): Promise<T> {
    const user = getActiveUser();
    const cacheKey = `${options.method || 'GET'}:${endpoint}:${user.id}`;

    if (useCache && (!options.method || options.method === 'GET')) {
      const cached = memoryCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
        return cached.data as T;
      }
    }

    const headers = {
      'Content-Type': 'application/json',
      'X-Simulated-User-Id': user.id,
      'X-Simulated-User-Email': user.email,
      ...options.headers,
    };

    try {
      const res = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }

      const data = await res.json();
      if (useCache && (!options.method || options.method === 'GET')) {
        memoryCache.set(cacheKey, { timestamp: Date.now(), data });
      }
      return data;
    } catch (err) {
      console.warn(`[ApiClient] Live API call to ${endpoint} failed, utilizing local fallback.`, err);
      return this.mockFallback<T>(endpoint, options);
    }
  }

  // Graceful fallback for mock mode / standalone local dev
  private mockFallback<T>(endpoint: string, _options: RequestInit): T {
    if (endpoint.startsWith('/observability/kpis')) {
      return mockEcosystemKpis as unknown as T;
    }
    if (endpoint.startsWith('/telemetry/dashboard')) {
      return mockObservabilityDashboard as unknown as T;
    }
    if (endpoint.startsWith('/analytics')) {
      return mockAnalyticsOverview as unknown as T;
    }
    const traceMatch = endpoint.match(/^\/telemetry\/trace\/([^?]+)/);
    if (traceMatch) {
      return {
        correlationId: decodeURIComponent(traceMatch[1]),
        startTimeUtc: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
        endTimeUtc: new Date().toISOString(),
        totalDurationMs: 1240,
        hasErrors: false,
        eventCount: mockObservabilityDashboard.recentEvents.length,
        events: mockObservabilityDashboard.recentEvents,
      } as unknown as T;
    }
    if (endpoint.startsWith('/agents')) {
      const parts = endpoint.split('/');
      if (parts.length >= 3 && parts[2]) {
        const found = mockAgents.find((a) => a.id === parts[2]);
        if (found) return found as unknown as T;
      }
      return {
        items: mockAgents,
        pageNumber: 1,
        pageSize: mockAgents.length,
        totalCount: mockAgents.length,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      } as unknown as T;
    }
    if (endpoint.includes('/transcript')) {
      const convId = endpoint.match(/\/conversations\/([a-zA-Z0-9-]+)\/transcript/)?.[1];
      return ((convId && mockConversationTranscripts[convId]) || mockTranscript) as unknown as T;
    }
    const convIdMatch = endpoint.match(/^\/conversations\/([a-zA-Z0-9-]+)(\?.*)?$/);
    if (convIdMatch && !endpoint.startsWith('/conversations?')) {
      const found = mockConversations.find((c) => c.id === convIdMatch[1]);
      if (found) {
        return {
          ...found,
          transcript: mockConversationTranscripts[found.id] || mockTranscript,
          messages:
            mockConversationMessages[found.id] ||
            [
              {
                id: 'msg-01',
                senderType: 'User',
                timestampUtc: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
                contentSnippet: 'Check the status of PO 884920 for vendor Acme Corp',
                totalTokens: 18,
                correlationId: found.correlationId,
              },
              {
                id: 'msg-02',
                senderType: 'Agent',
                timestampUtc: new Date(Date.now() - 1000 * 60 * 4).toISOString(),
                contentSnippet: 'I retrieved PO 884920 from SAP S/4HANA. Payment is cleared.',
                latencyMs: 420,
                modelName: 'gpt-4o',
                totalTokens: 85,
                promptTokens: 55,
                completionTokens: 30,
                correlationId: found.correlationId,
                toolCalls: [
                  {
                    toolName: 'SAP Customer Lookup Flow',
                    executionTimeMs: 420,
                    isSuccess: true,
                    requestPayloadSummary: 'PO: 884920, Vendor: Acme Corp',
                    responsePayloadSummary: 'Status: Cleared, Amount: $42,500.00',
                  },
                ],
              },
            ],
        } as unknown as T;
      }
    }
    if (endpoint.startsWith('/conversations')) {
      return {
        items: mockConversations,
        pageNumber: 1,
        pageSize: mockConversations.length,
        totalCount: mockConversations.length,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      } as unknown as T;
    }
    if (endpoint.startsWith('/telemetry') || endpoint.startsWith('/diagnostics/errors')) {
      return {
        items: mockErrorEvents,
        pageNumber: 1,
        pageSize: mockErrorEvents.length,
        totalCount: mockErrorEvents.length,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      } as unknown as T;
    }
    if (endpoint.startsWith('/audit/overview')) {
      return {
        totalEvents: mockAuditEvents.length,
        criticalEventsCount: mockAuditEvents.filter(e => e.severity === 'Critical').length,
        warningEventsCount: mockAuditEvents.filter(e => e.severity === 'Warning').length,
        events24hCount: mockAuditEvents.length,
        uniqueActorsCount: new Set(mockAuditEvents.map(e => e.actorPrincipalName)).size,
        topActions: [
          { action: 'AGENT_SHARED', count: 12, sharePercentage: 25.0 },
          { action: 'AGENT_ACCESS_REVOKED', count: 8, sharePercentage: 16.7 },
          { action: 'TRANSCRIPT_VIEWED', count: 7, sharePercentage: 14.6 },
          { action: 'USER_LOGIN', count: 6, sharePercentage: 12.5 },
          { action: 'AGENT_OWNER_CHANGED', count: 5, sharePercentage: 10.4 },
        ],
        topActors: [
          { actorPrincipalName: 'sarah.connor@contoso.com', actorDisplayName: 'Sarah Connor', actorType: 'Admin', eventCount: 22 },
          { actorPrincipalName: 'elena.rostova@contoso.com', actorDisplayName: 'Elena Rostova', actorType: 'Auditor', eventCount: 14 },
          { actorPrincipalName: 'david.miller@contoso.com', actorDisplayName: 'David Miller', actorType: 'User', eventCount: 12 },
        ]
      } as unknown as T;
    }
    const auditIdMatch = endpoint.match(/^\/audit\/([a-zA-Z0-9-]+)$/);
    if (auditIdMatch && !endpoint.includes('overview')) {
      const found = mockAuditEvents.find(e => e.id === auditIdMatch[1]) || mockAuditEvents[0];
      return found as unknown as T;
    }
    if (endpoint.startsWith('/audit')) {
      return {
        items: mockAuditEvents,
        pageNumber: 1,
        pageSize: mockAuditEvents.length,
        totalCount: mockAuditEvents.length,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      } as unknown as T;
    }
    if (endpoint.startsWith('/users')) {
      return {
        items: mockUsers,
        pageNumber: 1,
        pageSize: mockUsers.length,
        totalCount: mockUsers.length,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      } as unknown as T;
    }
    if (endpoint.startsWith('/sync/sources')) {
      return mockIntegrationSources as unknown as T;
    }
    if (endpoint.startsWith('/sync/jobs')) {
      return mockSyncJobs as unknown as T;
    }
    return [] as unknown as T;
  }

  // --- Public API Methods ---

  async getHealth(): Promise<HealthStatus> {
    return this.request<HealthStatus>('/health', {}, false);
  }

  async getEcosystemKpis(): Promise<EcosystemKpiSummary> {
    return this.request<EcosystemKpiSummary>('/observability/kpis');
  }

  async getAgents(
    pagination: PaginationParams = {},
    filters: AgentFilterParams = {}
  ): Promise<PagedResult<Agent>> {
    const q = new URLSearchParams();
    if (pagination.pageNumber) q.set('pageNumber', pagination.pageNumber.toString());
    if (pagination.pageSize) q.set('pageSize', pagination.pageSize.toString());
    if (pagination.sortBy || filters.sortBy) q.set('sortBy', filters.sortBy || pagination.sortBy || 'name');
    if (pagination.sortDirection) q.set('sortDescending', (pagination.sortDirection === 'desc').toString());
    if (filters.sortDescending !== undefined) q.set('sortDescending', filters.sortDescending.toString());
    if (pagination.searchTerm || filters.searchTerm) q.set('searchTerm', (filters.searchTerm || pagination.searchTerm)!.trim());
    if (filters.status) q.set('status', filters.status);
    if (filters.ownerUserId) q.set('ownerUserId', filters.ownerUserId);
    if (filters.departmentId) q.set('departmentId', filters.departmentId);
    if (filters.environmentId) q.set('environmentId', filters.environmentId);
    if (filters.health) q.set('health', filters.health);
    if (filters.createdFrom) q.set('createdFrom', filters.createdFrom);
    if (filters.createdTo) q.set('createdTo', filters.createdTo);

    const queryStr = q.toString() ? `?${q.toString()}` : '';
    const res = await this.request<any>(`/agents${queryStr}`);
    
    // Handle array or PagedResult
    if (Array.isArray(res)) {
      return {
        items: res,
        pageNumber: 1,
        pageSize: res.length,
        totalCount: res.length,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      };
    }
    return res;
  }

  async getAgentById(id: string): Promise<AgentDetail | null> {
    try {
      return await this.request<AgentDetail>(`/agents/${id}`);
    } catch {
      return null;
    }
  }

  async getAgentVersions(agentId: string): Promise<AgentVersion[]> {
    try {
      const res = await this.request<AgentVersion[]>(`/agents/${agentId}/versions`);
      return Array.isArray(res) ? res : [];
    } catch {
      return [];
    }
  }

  async transferOwnership(agentId: string, req: TransferOwnershipRequest): Promise<AgentDetail> {
    clearApiCache();
    return await this.request<AgentDetail>(`/agents/${agentId}/transfer-ownership`, {
      method: 'POST',
      body: JSON.stringify(req),
    });
  }

  async getAgentAccess(
    agentId: string,
    includeRevoked = true,
    searchTerm?: string,
    principalType?: string
  ): Promise<AgentShare[]> {
    try {
      const q = new URLSearchParams();
      q.set('includeRevoked', includeRevoked ? 'true' : 'false');
      if (searchTerm) q.set('searchTerm', searchTerm);
      if (principalType) q.set('principalType', principalType);
      const res = await this.request<AgentShare[]>(`/agents/${agentId}/access?${q.toString()}`);
      return Array.isArray(res) ? res : [];
    } catch {
      let filtered = mockAgentShares.filter((s) => s.agentId === agentId);
      if (!includeRevoked) {
        filtered = filtered.filter((s) => !s.revokedAtUtc);
      }
      if (searchTerm) {
        const lower = searchTerm.toLowerCase();
        filtered = filtered.filter((s) => 
          (s.principalDisplayName && s.principalDisplayName.toLowerCase().includes(lower)) || 
          (s.principalId && s.principalId.toLowerCase().includes(lower))
        );
      }
      if (principalType) {
        filtered = filtered.filter((s) => s.principalType === principalType);
      }
      return filtered;
    }
  }

  async getAgentUsage(agentId: string): Promise<AgentUsageSummary> {
    try {
      return await this.request<AgentUsageSummary>(`/agents/${agentId}/usage`);
    } catch {
      return {
        agentId,
        activeSessions24h: 180,
        uniqueUsers24h: 42,
        averageLatencyMs: 780,
        p95LatencyMs: 1120,
        errorRatePercentage: 1.2,
        totalTokensUsed24h: 450000,
        estimatedSpendUsd: 13.5,
        recentSnapshots: [],
      };
    }
  }

  async getAgentConversations(
    agentId: string,
    pagination: PaginationParams = {}
  ): Promise<PagedResult<Conversation>> {
    const q = new URLSearchParams();
    if (pagination.pageNumber) q.set('pageNumber', pagination.pageNumber.toString());
    if (pagination.pageSize) q.set('pageSize', pagination.pageSize.toString());

    const res = await this.request<any>(`/agents/${agentId}/conversations?${q.toString()}`);
    if (Array.isArray(res)) {
      return {
        items: res,
        pageNumber: 1,
        pageSize: res.length,
        totalCount: res.length,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      };
    }
    return res;
  }

  async createAgentShare(
    agentId: string,
    share: {
      principalType: PrincipalType;
      principalId: string;
      principalDisplayName: string;
      permissionLevel: PermissionLevel;
      expiresAtUtc?: string;
    }
  ): Promise<AgentShare> {
    clearApiCache();
    try {
      return await this.request<AgentShare>(`/agents/${agentId}/share`, {
        method: 'POST',
        body: JSON.stringify(share),
      });
    } catch {
      const user = getActiveUser();
      const newShare: AgentShare = {
        id: `sh-${Date.now()}`,
        agentId,
        sharedByUserId: user.id,
        sharedByName: user.displayName,
        principalType: share.principalType,
        principalId: share.principalId,
        principalDisplayName: share.principalDisplayName,
        permissionLevel: share.permissionLevel,
        permissionCode: share.permissionLevel === 'CoOwner' ? 'MANAGE' : share.permissionLevel === 'Contributor' ? 'EDIT' : 'USE',
        sharedAtUtc: new Date().toISOString(),
        expiresAtUtc: share.expiresAtUtc,
      };
      mockAgentShares.push(newShare);

      mockAuditEvents.unshift({
        id: `aud-${Date.now()}`,
        timestampUtc: new Date().toISOString(),
        actorUserId: user.id,
        actorPrincipalName: user.userPrincipalName,
        actorIpAddress: '127.0.0.1',
        action: 'AGENT_SHARE_CREATED',
        resource: 'AgentShare',
        resourceId: newShare.id,
        metadataJson: JSON.stringify(newShare),
      });
      return newShare;
    }
  }

  async revokeAgentShare(agentId: string, shareId: string, reason: string): Promise<boolean> {
    clearApiCache();
    try {
      await this.request<void>(`/agents/${agentId}/share/${shareId}?reason=${encodeURIComponent(reason)}`, {
        method: 'DELETE',
        body: JSON.stringify({ reason }),
      });
      return true;
    } catch {
      const idx = mockAgentShares.findIndex((s) => s.id === shareId);
      if (idx !== -1) {
        mockAgentShares[idx].revokedAtUtc = new Date().toISOString();
        mockAgentShares[idx].revocationReason = reason;
        const user = getActiveUser();
        mockAuditEvents.unshift({
          id: `aud-${Date.now()}`,
          timestampUtc: new Date().toISOString(),
          actorUserId: user.id,
          actorPrincipalName: user.userPrincipalName,
          actorIpAddress: '127.0.0.1',
          action: 'AGENT_SHARE_REVOKED',
          resource: 'AgentShare',
          resourceId: shareId,
          metadataJson: JSON.stringify({ reason }),
        });
        return true;
      }
      return false;
    }
  }

  async getUsers(
    pagination: PaginationParams = {},
    departmentId?: string
  ): Promise<PagedResult<User>> {
    const q = new URLSearchParams();
    if (pagination.pageNumber) q.set('pageNumber', pagination.pageNumber.toString());
    if (pagination.pageSize) q.set('pageSize', pagination.pageSize.toString());
    if (pagination.searchTerm) q.set('searchTerm', pagination.searchTerm);
    if (departmentId) q.set('departmentId', departmentId);

    const res = await this.request<any>(`/users?${q.toString()}`);
    if (Array.isArray(res)) {
      return {
        items: res,
        pageNumber: 1,
        pageSize: res.length,
        totalCount: res.length,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      };
    }
    return res;
  }

  async getUserById(id: string): Promise<any | null> {
    try {
      return await this.request<any>(`/users/${id}`);
    } catch {
      return mockUsers.find((u) => u.id === id) || null;
    }
  }

  async getConversations(
    filterOrAgentId?: string | ConversationFilterParams,
    pagination: PaginationParams = {}
  ): Promise<PagedResult<Conversation>> {
    const q = new URLSearchParams();
    if (pagination.pageNumber) q.set('pageNumber', pagination.pageNumber.toString());
    if (pagination.pageSize) q.set('pageSize', pagination.pageSize.toString());

    if (typeof filterOrAgentId === 'string') {
      if (filterOrAgentId && filterOrAgentId !== 'all') q.set('agentId', filterOrAgentId);
    } else if (filterOrAgentId) {
      if (filterOrAgentId.agentId && filterOrAgentId.agentId !== 'all') q.set('agentId', filterOrAgentId.agentId);
      if (filterOrAgentId.userId && filterOrAgentId.userId !== 'all') q.set('userId', filterOrAgentId.userId);
      if (filterOrAgentId.outcome && filterOrAgentId.outcome !== 'all') q.set('outcome', filterOrAgentId.outcome);
      if (filterOrAgentId.status && filterOrAgentId.status !== 'all') q.set('status', filterOrAgentId.status);
      if (filterOrAgentId.fromUtc) q.set('fromUtc', filterOrAgentId.fromUtc);
      if (filterOrAgentId.toUtc) q.set('toUtc', filterOrAgentId.toUtc);
      if (filterOrAgentId.searchTerm) q.set('searchTerm', filterOrAgentId.searchTerm);
    }

    try {
      const res = await this.request<any>(`/conversations?${q.toString()}`, {}, false);
      if (Array.isArray(res)) {
        return {
          items: res,
          pageNumber: 1,
          pageSize: res.length,
          totalCount: res.length,
          totalPages: 1,
          hasPreviousPage: false,
          hasNextPage: false,
        };
      }
      return res;
    } catch {
      return {
        items: [],
        pageNumber: 1,
        pageSize: 15,
        totalCount: 0,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      };
    }
  }

  async getConversationById(id: string, reason?: string, unmaskPii: boolean = false): Promise<Conversation | null> {
    const q = new URLSearchParams();
    if (reason) q.set('reason', reason);
    if (unmaskPii) q.set('unmaskPii', 'true');

    try {
      return await this.request<Conversation>(`/conversations/${id}${q.toString() ? `?${q.toString()}` : ''}`, {}, false);
    } catch {
      return mockConversations.find((c) => c.id === id) || null;
    }
  }

  async getTranscript(conversationId: string, reason?: string, unmaskPii: boolean = false): Promise<Transcript> {
    const q = new URLSearchParams();
    if (reason) q.set('reason', reason);
    if (unmaskPii) q.set('unmaskPii', 'true');

    try {
      const data = await this.request<any>(`/conversations/${conversationId}/transcript${q.toString() ? `?${q.toString()}` : ''}`, {}, false);
      if (data) {
        if (!data.turns || data.turns.length === 0) {
          const rawStr = data.rawTranscriptJson || data.maskedTranscriptJson;
          if (rawStr) {
            try {
              const rawItems = JSON.parse(rawStr);
              const maskedItems = JSON.parse(data.maskedTranscriptJson || '[]');
              data.turns = rawItems.map((item: any, idx: number) => ({
                turnId: idx + 1,
                sender: item.sender?.toLowerCase() === 'agent' ? 'Agent' : 'User',
                timestamp: new Date().toISOString(),
                text: item.text || '',
                maskedText: maskedItems[idx]?.text || item.text || '',
                hasPii: (maskedItems[idx]?.text || '').includes('[REDACTED'),
              }));
            } catch {
              data.turns = mockTranscript.turns;
            }
          } else {
            data.turns = mockTranscript.turns;
          }
        }
        return data as Transcript;
      }
    } catch {
      // fallback
    }
    return mockTranscript;
  }

  async logTranscriptInspection(transcriptId: string, isUnmasked: boolean, reason: string): Promise<void> {
    const user = getActiveUser();
    mockAuditEvents.unshift({
      id: `aud-${Date.now()}`,
      timestampUtc: new Date().toISOString(),
      actorUserId: user.id,
      actorPrincipalName: user.userPrincipalName,
      actorIpAddress: '127.0.0.1',
      action: 'TRANSCRIPT_PII_UNMASKED',
      resource: 'Transcript',
      resourceId: transcriptId,
      metadataJson: JSON.stringify({ isUnmasked, reason }),
    });
  }

  async getTelemetryErrors(
    pagination: PaginationParams = {},
    filters: { agentId?: string; component?: string } = {}
  ): Promise<PagedResult<ErrorEvent>> {
    const q = new URLSearchParams();
    if (pagination.pageNumber) q.set('pageNumber', pagination.pageNumber.toString());
    if (pagination.pageSize) q.set('pageSize', pagination.pageSize.toString());
    if (filters.agentId) q.set('agentId', filters.agentId);
    if (filters.component) q.set('component', filters.component);

    const res = await this.request<any>(`/telemetry/errors?${q.toString()}`);
    if (Array.isArray(res)) {
      return {
        items: res,
        pageNumber: 1,
        pageSize: res.length,
        totalCount: res.length,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      };
    }
    return res;
  }

  async getToolInvocations(agentId: string): Promise<any[]> {
    try {
      return await this.request<any[]>(`/telemetry/tools/${agentId}`);
    } catch {
      return [];
    }
  }

  async getAuditTrail(
    filters: AuditFilterParams = {}
  ): Promise<PagedResult<AuditEvent>> {
    const q = new URLSearchParams();
    if (filters.pageNumber) q.set('pageNumber', filters.pageNumber.toString());
    if (filters.pageSize) q.set('pageSize', filters.pageSize.toString());
    if (filters.searchTerm) q.set('searchTerm', filters.searchTerm);
    if (filters.timeRange) q.set('timeRange', filters.timeRange);
    if (filters.action) q.set('action', filters.action);
    if (filters.actor) q.set('actor', filters.actor);
    if (filters.resource) q.set('resource', filters.resource);
    if (filters.agentId) q.set('agentId', filters.agentId);
    if (filters.severity) q.set('severity', filters.severity);
    if (filters.startDateUtc) q.set('startDateUtc', filters.startDateUtc);
    if (filters.endDateUtc) q.set('endDateUtc', filters.endDateUtc);

    const res = await this.request<any>(`/audit?${q.toString()}`);
    if (Array.isArray(res)) {
      return {
        items: res,
        pageNumber: 1,
        pageSize: res.length,
        totalCount: res.length,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      };
    }
    return res;
  }

  async getAuditOverview(): Promise<AuditOverview> {
    return this.request<AuditOverview>('/audit/overview');
  }

  async getAuditEventById(id: string): Promise<AuditEvent> {
    return this.request<AuditEvent>(`/audit/${id}`);
  }

  async recordAuditEvent(event: Partial<AuditEvent>): Promise<{ id: string; message: string }> {
    clearApiCache();
    return this.request<{ id: string; message: string }>('/audit/event', {
      method: 'POST',
      body: JSON.stringify(event)
    }, false);
  }

  async getIntegrationSources(): Promise<IntegrationSource[]> {
    return this.request<IntegrationSource[]>('/sync/sources');
  }

  async getSyncJobs(): Promise<SyncJob[]> {
    return this.request<SyncJob[]>('/sync/jobs');
  }

  async triggerManualSync(sourceId: string): Promise<SyncJob> {
    clearApiCache();
    return this.request<SyncJob>(`/sync/sources/${sourceId}/run`, { method: 'POST' }, false);
  }

  async getMyPermissions(): Promise<{ userId: string; userPrincipalName: string; platformRole: string; permissions: string[] }> {
    return this.request<{ userId: string; userPrincipalName: string; platformRole: string; permissions: string[] }>('/rbac/me/permissions', {}, false);
  }

  async shareAgent(
    agentId: string, 
    data: { principalType: number; principalId: string; principalDisplayName: string; permissionLevel: number; expiresAtUtc?: string }
  ): Promise<any> {
    clearApiCache();
    return this.request<any>(`/agents/${agentId}/share`, {
      method: 'POST',
      body: JSON.stringify(data),
    }, false);
  }

  async revokeShare(agentId: string, shareId: string, reason?: string): Promise<void> {
    clearApiCache();
    const q = reason ? `?reason=${encodeURIComponent(reason)}` : '';
    await this.request<any>(`/agents/${agentId}/share/${shareId}${q}`, { method: 'DELETE' }, false);
  }

  async getRbacRoles(): Promise<any[]> {
    return this.request<any[]>('/rbac/roles');
  }

  async getRbacPermissions(): Promise<any[]> {
    return this.request<any[]>('/rbac/permissions');
  }

  async createRbacRole(data: { name: string; description: string; permissionCodes: string[] }): Promise<any> {
    clearApiCache();
    return this.request<any>('/rbac/roles', {
      method: 'POST',
      body: JSON.stringify(data),
    }, false);
  }

  // ==========================================
  // Unified Observability & Telemetry APIs
  // ==========================================

  async getObservabilityDashboard(timeRange = '24h'): Promise<ObservabilityDashboard> {
    return this.request<ObservabilityDashboard>(`/telemetry/dashboard?timeRange=${encodeURIComponent(timeRange)}`, {}, false);
  }

  async getTelemetryEvents(
    filters?: TelemetryFilterParams,
    page = 1,
    pageSize = 20
  ): Promise<PagedResult<TelemetryEvent>> {
    const q = new URLSearchParams();
    q.set('pageNumber', page.toString());
    q.set('pageSize', pageSize.toString());
    if (filters?.agentId) q.set('agentId', filters.agentId);
    if (filters?.eventType) q.set('eventType', filters.eventType);
    if (filters?.severity) q.set('severity', filters.severity);
    if (filters?.status) q.set('status', filters.status);
    if (filters?.source) q.set('source', filters.source);
    if (filters?.correlationId) q.set('correlationId', filters.correlationId);
    if (filters?.searchTerm) q.set('searchTerm', filters.searchTerm);
    return this.request<PagedResult<TelemetryEvent>>(`/telemetry/events?${q.toString()}`, {}, false);
  }

  async getCorrelatedTrace(correlationId: string): Promise<CorrelatedTrace> {
    return this.request<CorrelatedTrace>(`/telemetry/trace/${encodeURIComponent(correlationId)}`, {}, false);
  }

  async getAgentTelemetrySummary(agentId: string): Promise<AgentTelemetrySummary> {
    return this.request<AgentTelemetrySummary>(`/telemetry/agent/${encodeURIComponent(agentId)}`, {}, false);
  }

  async ingestTelemetryBatch(events: any[]): Promise<any> {
    clearApiCache();
    return this.request<any>('/telemetry/ingest', {
      method: 'POST',
      body: JSON.stringify(events),
    }, false);
  }

  private buildAnalyticsQuery(params?: AnalyticsTimeRangeParams): string {
    if (!params) return '';
    const q = new URLSearchParams();
    if (params.timeRange) q.set('timeRange', params.timeRange);
    if (params.startDateUtc) q.set('startDateUtc', params.startDateUtc);
    if (params.endDateUtc) q.set('endDateUtc', params.endDateUtc);
    if (params.agentId) q.set('agentId', params.agentId);
    if (params.department) q.set('department', params.department);
    const qs = q.toString();
    return qs ? `?${qs}` : '';
  }

  async getAnalyticsOverview(params?: AnalyticsTimeRangeParams): Promise<AnalyticsOverview> {
    return this.request<AnalyticsOverview>(`/analytics/overview${this.buildAnalyticsQuery(params)}`, {}, false);
  }

  async getAgentAnalytics(params?: AnalyticsTimeRangeParams): Promise<AgentAnalytics> {
    return this.request<AgentAnalytics>(`/analytics/agents${this.buildAnalyticsQuery(params)}`, {}, false);
  }

  async getUserAnalytics(params?: AnalyticsTimeRangeParams): Promise<UserAnalytics> {
    return this.request<UserAnalytics>(`/analytics/users${this.buildAnalyticsQuery(params)}`, {}, false);
  }

  async getModelAnalytics(params?: AnalyticsTimeRangeParams): Promise<ModelAnalytics> {
    return this.request<ModelAnalytics>(`/analytics/models${this.buildAnalyticsQuery(params)}`, {}, false);
  }

  async getToolAnalytics(params?: AnalyticsTimeRangeParams): Promise<ToolAnalytics> {
    return this.request<ToolAnalytics>(`/analytics/tools${this.buildAnalyticsQuery(params)}`, {}, false);
  }

  async getErrorAnalytics(params?: AnalyticsTimeRangeParams): Promise<ErrorAnalytics> {
    return this.request<ErrorAnalytics>(`/analytics/errors${this.buildAnalyticsQuery(params)}`, {}, false);
  }

  // ==========================================
  // Microsoft Integration & Adapter APIs
  // ==========================================

  async getEcosystemIntegrationHealth(): Promise<EcosystemIntegrationHealth> {
    try {
      return await this.request<EcosystemIntegrationHealth>('/integrations/health', {}, false);
    } catch {
      return {
        overallStatus: 'Healthy',
        providerMode: 'mock',
        connectedProvidersCount: 8,
        totalProvidersCount: 8,
        syncSuccessRatePercent: 100.0,
        averageLatencyMs: 34.2,
        dataFreshnessLagSeconds: 120,
        evaluatedAtUtc: new Date().toISOString(),
        providers: [],
      };
    }
  }

  async getIntegrationProviders(): Promise<ProviderMetadata[]> {
    try {
      return await this.request<ProviderMetadata[]>('/integrations/providers', {}, false);
    } catch {
      return [];
    }
  }

  async getIntegrationProviderDetail(providerKey: string): Promise<ProviderMetadata> {
    return this.request<ProviderMetadata>(`/integrations/providers/${encodeURIComponent(providerKey)}`, {}, false);
  }

  async triggerProviderSync(providerKey: string): Promise<SyncResult> {
    clearApiCache();
    return this.request<SyncResult>(`/integrations/providers/${encodeURIComponent(providerKey)}/sync`, {
      method: 'POST',
    }, false);
  }

  async triggerSyncAllProviders(): Promise<SyncResult[]> {
    clearApiCache();
    return this.request<SyncResult[]>('/integrations/sync-all', {
      method: 'POST',
    }, false);
  }

  async getIntegrationSyncJobs(): Promise<SyncJobHistoryItem[]> {
    try {
      return await this.request<SyncJobHistoryItem[]>('/integrations/jobs', {}, false);
    } catch {
      return [];
    }
  }
}

export const apiClient = new ApiClient();
