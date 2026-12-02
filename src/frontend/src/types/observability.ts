export type ConversationStatus = 'Active' | 'Completed' | 'Abandoned' | 'ErrorTerminated';
export type SenderType = 'User' | 'Agent' | 'System';
export type ToolType = 'PowerAutomateFlow' | 'CustomConnector' | 'OpenApiPlugin' | 'BotAction';
export type KnowledgeType = 'SharePointSite' | 'OneDriveFolder' | 'DataverseTable' | 'PublicWebsite' | 'UploadedFile';
export type Severity = 'Verbose' | 'Information' | 'Warning' | 'Error' | 'Critical';

// Canonical 13 Telemetry Event Types
export type TelemetryEventType =
  | 'AgentRequest'
  | 'AgentResponse'
  | 'ConversationStarted'
  | 'ConversationCompleted'
  | 'MessageSent'
  | 'MessageReceived'
  | 'ModelInvoked'
  | 'ToolInvoked'
  | 'KnowledgeSourceAccessed'
  | 'DependencyCall'
  | 'Error'
  | 'Warning'
  | 'SecurityEvent'
  | 'AGENT_REQUEST'
  | 'AGENT_RESPONSE'
  | 'CONVERSATION_STARTED'
  | 'CONVERSATION_COMPLETED'
  | 'MESSAGE_SENT'
  | 'MESSAGE_RECEIVED'
  | 'MODEL_INVOKED'
  | 'TOOL_INVOKED'
  | 'KNOWLEDGE_SOURCE_ACCESSED'
  | 'DEPENDENCY_CALL'
  | 'ERROR'
  | 'WARNING'
  | 'SECURITY_EVENT';

export type TelemetrySeverity = 'Verbose' | 'Information' | 'Warning' | 'Error' | 'Critical';

export interface TelemetryEvent {
  id: string;
  timestampUtc: string;
  agentId?: string;
  agentName?: string;
  userId?: string;
  userDisplayName?: string;
  conversationId?: string;
  correlationId: string;
  eventType: TelemetryEventType;
  eventTypeName: string;
  severity: TelemetrySeverity;
  severityName: string;
  durationMs?: number;
  status: string;
  source: string;

  // Structured query properties
  modelName?: string;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  toolName?: string;
  toolType?: string;
  knowledgeSourceName?: string;
  dependencyTarget?: string;
  dependencyType?: string;
  httpStatusCode?: number;
  errorCode?: string;
  errorMessage?: string;
  stackTrace?: string;
  clientIpAddress?: string;
  channel?: string;
  metadataJson?: string;
}

export interface CorrelatedTrace {
  correlationId: string;
  agentId?: string;
  agentName?: string;
  conversationId?: string;
  startTimeUtc: string;
  endTimeUtc: string;
  totalDurationMs: number;
  hasErrors: boolean;
  eventCount: number;
  events: TelemetryEvent[];
}

export interface UnusualActivityAlert {
  id: string;
  title: string;
  description: string;
  severity: 'Information' | 'Warning' | 'Critical';
  metric: string;
  observedValue: number;
  baselineValue: number;
  detectedAtUtc: string;
  agentId?: string;
  agentName?: string;
}

export interface ModelTelemetrySummary {
  modelName: string;
  invocationsCount: number;
  totalTokensUsed: number;
  averageLatencyMs: number;
  errorRatePercentage: number;
  estimatedCostUsd: number;
}

export interface ToolTelemetrySummary {
  toolName: string;
  toolType: string;
  executionCount: number;
  successRatePercentage: number;
  averageExecutionTimeMs: number;
  mostCommonError?: string;
}

export interface InfrastructureTelemetrySummary {
  serviceName: string;
  targetEndpoint: string;
  healthStatus: 'Healthy' | 'Degraded' | 'Critical';
  callCount: number;
  averageLatencyMs: number;
  errorRatePercentage: number;
}

export interface ObservabilityDashboard {
  requestVolume: number;
  successRatePercentage: number;
  errorRatePercentage: number;
  averageLatencyMs: number;
  p95LatencyMs: number;
  activeAgentsCount: number;
  activeUsersCount: number;
  latestEventTimestampUtc: string;
  dataFreshnessSeconds: number;
  dataFreshnessText: string;

  recentErrors: TelemetryEvent[];
  recentEvents: TelemetryEvent[];
  unusualActivityAlerts: UnusualActivityAlert[];
  topModels: ModelTelemetrySummary[];
  topTools: ToolTelemetrySummary[];
  infrastructureServices: InfrastructureTelemetrySummary[];
}

export interface AgentTelemetrySummary {
  agentId: string;
  agentName: string;
  requestCount: number;
  errorCount: number;
  successRatePercentage: number;
  averageLatencyMs: number;
  p95LatencyMs: number;
  recentEvents: TelemetryEvent[];
  correlatedConversations: {
    conversationId: string;
    externalIdentifier: string;
    correlationId: string;
    startedAtUtc: string;
    durationMs: number;
    messageCount: number;
    hasErrors: boolean;
  }[];
}

export interface TelemetryFilterParams {
  agentId?: string;
  eventType?: string;
  severity?: string;
  status?: string;
  source?: string;
  correlationId?: string;
  searchTerm?: string;
  fromUtc?: string;
  toUtc?: string;
}

export type ConversationOutcome = 'Resolved' | 'Escalated' | 'Abandoned' | 'Failed';

export interface ToolCallSummary {
  toolName: string;
  toolType: string;
  executionTimeMs: number;
  isSuccess: boolean;
  httpStatus?: number;
  requestPayloadSummary?: string;
  responsePayloadSummary?: string;
  errorMessage?: string;
}

export interface KnowledgeSourceSummary {
  sourceName: string;
  sourceType: string;
  documentsRetrieved: number;
  confidenceScore?: number;
  durationMs: number;
}

export interface ConversationFilterParams {
  searchTerm?: string;
  agentId?: string;
  userId?: string;
  outcome?: ConversationOutcome | 'all';
  status?: ConversationStatus | 'all';
  fromUtc?: string;
  toUtc?: string;
}

export interface Conversation {
  id: string;
  agentId: string;
  agentName?: string;
  userId?: string;
  userPrincipalName?: string;
  userDisplayName?: string;
  userName?: string;
  externalIdentifier?: string;
  externalSessionId?: string;
  correlationId: string;
  channel: string;
  startedAtUtc: string;
  endedAtUtc?: string;
  sourceTimestampUtc?: string;
  ingestedAtUtc?: string;
  durationMs: number;
  messageCount: number;
  status: ConversationStatus;
  outcome?: ConversationOutcome;
  sentimentScore?: number;
  userSatisfactionRating?: number;
  hasPiiDetected?: boolean;
  isTranscriptAccessAllowed?: boolean;
  isAuditLogged?: boolean;
  transcript?: Transcript | null;
  messages?: ChatMessage[];
}

export interface ChatMessage {
  id: string;
  conversationId?: string;
  externalMessageId?: string;
  senderType: SenderType;
  sourceTimestampUtc?: string;
  ingestedAtUtc?: string;
  timestampUtc: string;
  contentSnippet: string;
  tokenCountEstimate?: number;
  latencyMs?: number;
  // Technical metadata
  modelName?: string;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  correlationId?: string;
  toolCalls?: ToolCallSummary[];
  knowledgeSources?: KnowledgeSourceSummary[];
  telemetryEventIds?: string[];
  toolInvocations?: ToolInvocation[];
}

export interface TranscriptTurn {
  turnId: number;
  sender: 'User' | 'Agent' | 'System';
  timestamp: string;
  text: string;
  maskedText: string;
  hasPii: boolean;
  latencyMs?: number;
  toolCall?: {
    name: string;
    type: string;
    isSuccess: boolean;
    durationMs: number;
    requestSummary?: string;
    responseSummary?: string;
  };
}

export interface Transcript {
  id: string;
  conversationId?: string;
  externalIdentifier?: string;
  externalTranscriptId?: string;
  rawTranscriptJson: string;
  maskedTranscriptJson: string;
  redactedTranscriptJson?: string;
  dataClassification?: string;
  retentionExpiresAtUtc?: string;
  isRedacted?: boolean;
  redactionPolicyApplied?: string;
  requiresAccessLogging?: boolean;
  lastAuditedAccessUtc?: string;
  lastAuditedByPrincipal?: string;
  turns?: TranscriptTurn[];
  hasPiiDetected: boolean;
  piiEntitiesCount: number;
  detectedTopics?: string[];
  sentimentScore?: number;
  language: string;
  sourceTimestampUtc?: string;
  ingestedAtUtc?: string;
  lastSyncedAtUtc?: string;
}

export interface ToolInvocation {
  id: string;
  conversationId: string;
  agentId: string;
  traceId?: string;
  toolName: string;
  toolType: ToolType;
  startedAtUtc: string;
  executionTimeMs: number;
  isSuccess: boolean;
  httpStatus?: number;
  errorMessage?: string;
  requestPayloadSummary?: string;
  responsePayloadSummary?: string;
}

export interface KnowledgeSourceInvocation {
  id: string;
  agentId: string;
  conversationId?: string;
  sourceType: KnowledgeType;
  queryText: string;
  documentsRetrieved: number;
  confidenceScore?: number;
  durationMs: number;
  timestampUtc: string;
}

export interface ErrorEvent {
  id: string;
  agentId: string;
  agentName?: string;
  conversationId?: string;
  traceId?: string;
  errorCode: string;
  message: string;
  component: string;
  stackTrace?: string;
  sourceTimestampUtc: string;
  /** The API returns this name; sourceTimestampUtc is used by the mock data. */
  timestampUtc?: string;
  ingestedAtUtc: string;
  isResolved: boolean;
}

export interface MetricSnapshot {
  id: string;
  agentId?: string;
  timestampUtc: string;
  timeGranularity: 'Hourly' | 'Daily' | 'Weekly';
  activeUsers: number;
  totalConversations: number;
  averageLatencyMs: number;
  p95LatencyMs: number;
  errorRatePercentage: number;
  totalTokensUsed: number;
}

export interface EcosystemKpiSummary {
  totalAgents: number;
  publishedAgents: number;
  activeSessions24h: number;
  uniqueUsers24h: number;
  p95LatencyMs: number;
  errorRatePercentage: number;
  activeSharesCount: number;
  totalTokens24h: number;
  estimatedSpendUsd: number;
  /** Seconds since the most recent successful sync; null when nothing has synced yet. */
  dataFreshnessLagSeconds: number | null;
}
