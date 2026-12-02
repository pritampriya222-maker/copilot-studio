export interface AnalyticsTimeRangeParams {
  timeRange?: string; // 24h, 7d, 30d, 90d, custom
  startDateUtc?: string;
  endDateUtc?: string;
  agentId?: string;
  department?: string;
}

export interface TimeSeriesDataPoint {
  timestampUtc: string;
  label: string;
  sessionsCount: number;
  messagesCount: number;
  activeUsersCount: number;
  errorCount: number;
  averageLatencyMs: number;
}

export interface DepartmentUsage {
  department: string;
  sessionsCount: number;
  messagesCount: number;
  uniqueUsersCount: number;
  sharePercentage: number;
}

export interface AgentPerformanceSummary {
  agentId: string;
  agentName: string;
  department: string;
  environment: string;
  sessionsCount: number;
  uniqueUsersCount: number;
  messagesCount: number;
  successRatePercentage: number;
  failureRatePercentage: number;
  averageLatencyMs: number;
  p95LatencyMs: number;
  returningUsersCount: number;
  lastActivityUtc: string;
}

export interface AgentAnalytics {
  totalSessions: number;
  totalUniqueUsers: number;
  totalMessages: number;
  overallSuccessRatePercentage: number;
  overallFailureRatePercentage: number;
  averageLatencyMs: number;
  p95LatencyMs: number;
  returningUsersCount: number;
  returningUsersPercentage: number;
  activityOverTime: TimeSeriesDataPoint[];
  usageByDepartment: DepartmentUsage[];
  usageByAgent: AgentPerformanceSummary[];
}

export interface UserAdoptionSummary {
  userId: string;
  userPrincipalName: string;
  displayName: string;
  department: string;
  agentsUsedCount: number;
  sessionsCount: number;
  messagesCount: number;
  lastActivityUtc: string;
}

export interface UserAnalytics {
  totalActiveUsers: number;
  averageSessionsPerUser: number;
  averageMessagesPerUser: number;
  singleAgentUsersCount: number;
  multiAgentUsersCount: number;
  topUsers: UserAdoptionSummary[];
  departmentAdoption: DepartmentUsage[];
}

export interface ModelPerformanceSummary {
  modelName: string;
  requestsCount: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  averageLatencyMs: number;
  errorCount: number;
  errorRatePercentage: number;
  estimatedCostUsd: number;
  tokenSharePercentage: number;
}

export interface ModelAnalytics {
  totalModelRequests: number;
  totalTokensConsumed: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalEstimatedCostUsd: number;
  averageModelLatencyMs: number;
  overallModelErrorRatePercentage: number;
  models: ModelPerformanceSummary[];
}

export interface ToolPerformanceSummary {
  toolName: string;
  toolType: string;
  invocationCount: number;
  successCount: number;
  failureCount: number;
  successRatePercentage: number;
  averageExecutionTimeMs: number;
  p95ExecutionTimeMs: number;
  agentDistribution: string[];
  mostCommonError: string;
}

export interface ToolAnalytics {
  totalInvocations: number;
  overallSuccessRatePercentage: number;
  averageExecutionTimeMs: number;
  tools: ToolPerformanceSummary[];
}

export interface ErrorByType {
  errorCode: string;
  errorMessageSummary: string;
  count: number;
  percentageOfTotal: number;
  mostCommonSeverity: string;
}

export interface ErrorByAgent {
  agentId: string;
  agentName: string;
  errorCount: number;
  failureRatePercentage: number;
  topErrorCode: string;
}

export interface ErrorSeverityBreakdown {
  severity: string;
  count: number;
  percentage: number;
}

export interface ErrorAnalytics {
  totalErrors: number;
  errorRatePercentage: number;
  errorsByType: ErrorByType[];
  errorsByAgent: ErrorByAgent[];
  errorsOverTime: TimeSeriesDataPoint[];
  severityBreakdown: ErrorSeverityBreakdown[];
}

export interface AnalyticsOverview {
  timeRangeApplied: string;
  effectiveStartDateUtc: string;
  effectiveEndDateUtc: string;
  aggregatedAtUtc: string;
  freshnessLagSeconds: number;
  dataFreshnessNotice: string;
  totalSessions: number;
  activeUsers: number;
  totalMessages: number;
  successRatePercentage: number;
  averageLatencyMs: number;
  p95LatencyMs: number;
  totalTokensUsed: number;
  estimatedSpendUsd: number;
  agentAnalytics: AgentAnalytics;
  userAnalytics: UserAnalytics;
  modelAnalytics: ModelAnalytics;
  toolAnalytics: ToolAnalytics;
  errorAnalytics: ErrorAnalytics;
}
