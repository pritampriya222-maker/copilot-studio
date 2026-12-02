# Enterprise Analytics Layer Architecture & Metric Model

## 1. Overview & Core Purpose
The **Enterprise Analytics Layer** transforms raw operational telemetry, conversational session transcripts, agent metadata, and tool execution traces into authoritative, actionable enterprise business metrics. 

Rather than overwhelming administrators and business leaders with thousands of raw logs, the layer provides:
- **Financial & Capacity Governance:** Foundation model token volume, cost allocation across model tiers (`gpt-4o`, `gpt-4o-mini`, `claude-3-5-sonnet`, `text-embedding`), and departmental spend rollups.
- **Agent Utilization & SLAs:** Session volumes, user adoption, turning frequencies, resolution rates, and turn latency distributions (Average vs. P95 latency).
- **Tool & Plugin Reliability:** Upstream connector latency, failure rates, exception classification, and agent distribution.
- **Enterprise Adoption Cohorts:** Single-agent vs. multi-agent users, returning user rates, and departmental engagement shares.
- **Honest Data Freshness:** Clear, truthful timestamps and sync lag indicators (`FreshnessLagSeconds`) with zero deceptive "real-time" streaming claims on aggregate rollups.

---

## 2. Metric Definitions & Mathematical Formulas

### 2.1 Agent Analytics
| Metric | Definition / Calculation Formula | Business Significance |
| :--- | :--- | :--- |
| **Total Sessions** | `Count(Conversations WHERE StartedAtUtc ∈ [Start, End])` | Total conversational interactions initiated by enterprise employees. |
| **Unique Users** | `Distinct(Conversations.UserId WHERE StartedAtUtc ∈ [Start, End])` | Breadth of individual employee adoption. |
| **Total Messages** | `Sum(Conversations.MessageCount)` | Total conversational turns exchanged between users and agents. |
| **Success Rate %** | `(Count(Outcome == Resolved OR (Status == Completed AND Outcome != Failed)) / TotalSessions) * 100` | Percentage of interactions resulting in business resolution without unhandled errors. |
| **Failure Rate %** | `(Count(Outcome == Failed OR Status == ErrorTerminated) / TotalSessions) * 100` | Percentage of turns aborted due to runtime faults, connector outages, or policy denials. |
| **Average Latency** | `Mean(Conversations.DurationMs WHERE DurationMs > 0)` | Overall average session execution duration in milliseconds. |
| **P95 Latency** | `95th Percentile(Conversations.DurationMs)` | SLA threshold: 95% of sessions complete faster than this value. Eliminates long-tail skew. |
| **Returning Users** | `Count(Distinct UserId WHERE UserSessionCount > 1)` | Measures recurring habituation and retention among employees. |
| **Returning User %** | `(ReturningUsersCount / UniqueUsersCount) * 100` | Proportion of users who returned for multiple conversational sessions. |

### 2.2 User Analytics
| Metric | Definition / Calculation Formula | Business Significance |
| :--- | :--- | :--- |
| **Active Users** | `Distinct(UserId)` across all sessions in time range | Total unique employee workforce actively leveraging AI agents. |
| **Avg Sessions / User** | `TotalSessions / ActiveUsers` | Frequency of interaction per employee. |
| **Avg Messages / User** | `TotalMessages / ActiveUsers` | Depth of conversational queries per employee. |
| **Single-Agent Users** | `Count(Users WHERE DistinctAgentsUsed == 1)` | Users with siloed / single-purpose agent adoption. |
| **Multi-Agent Users** | `Count(Users WHERE DistinctAgentsUsed > 1)` | Advanced cross-functional AI power users. |

### 2.3 Foundation Model Analytics
| Metric | Calculation Formula / Baseline Cost Tier | Business Significance |
| :--- | :--- | :--- |
| **Model Requests** | `Count(TelemetryEvents WHERE EventType == ModelInvoked AND ModelName == M)` | Direct LLM completions executed. |
| **Prompt Tokens** | `Sum(TelemetryEvents.PromptTokens)` | Input context volume (system prompts, history, grounding sources). |
| **Completion Tokens** | `Sum(TelemetryEvents.CompletionTokens)` | Generated agent response token volume. |
| **Total Tokens** | `PromptTokens + CompletionTokens` | Billed token capacity. |
| **Token Share %** | `(ModelTotalTokens / FleetTotalTokens) * 100` | Distribution of enterprise capacity across models. |
| **Estimated Cost ($)** | `TotalTokens * CostPerToken(ModelTier)`<br>• `gpt-4o`: $0.000025 / token<br>• `gpt-4o-mini`: $0.000005 / token<br>• `claude-3-5-sonnet`: $0.000030 / token<br>• Embeddings: $0.000001 / token | Financial estimation for chargeback and budget tracking. |

### 2.4 Tool & Connector Analytics
| Metric | Calculation Formula | Business Significance |
| :--- | :--- | :--- |
| **Invocations** | `Count(ToolInvocations WHERE StartedAtUtc ∈ [Start, End])` | Volume of external API and flow integrations executed. |
| **Success Rate %** | `(ToolSuccessCount / TotalToolInvocations) * 100` | Reliability of upstream enterprise connectors (SAP, ServiceNow, SharePoint). |
| **Avg Execution Time** | `Mean(ToolInvocations.ExecutionTimeMs)` | Upstream dependency response time. |
| **Agent Distribution** | `Distinct(Agents)` utilizing the tool | Scope of impact if this integration experiences degradation. |

### 2.5 Error Diagnostics Analytics
| Metric | Calculation Formula | Business Significance |
| :--- | :--- | :--- |
| **Errors by Type** | Group by `ErrorCode`, count and percentage of total | Identifies systemic connector or quota failures (e.g., 504, 401, 429). |
| **Errors by Agent** | Group by `AgentId`, error count, failure rate %, top code | Pinpoints specific bots requiring prompt or integration remediation. |
| **Severity Breakdown** | Count and percentage by `Critical`, `Error`, `Warning`, `Information` | Prioritizes operational incident response. |

---

## 3. High-Performance Caching & Architecture

```
[ Frontend (/analytics) ]
         │
         ▼  HTTP GET (X-Simulated-User-Id / Bearer Token)
[ AnalyticsController ] ──── (RBAC: analytics.read / analytics.read_all)
         │
         ▼
[ AnalyticsService ]
         │
         ├─► [ IMemoryCache (60s TTL) ] ── (Cache Hit: Return in < 2ms)
         │
         ▼ (Cache Miss)
[ EfAnalyticsRepository ]
         │
         ▼ (Single round-trip aggregated LINQ / SQL query)
[ ApplicationDbContext (PostgreSQL / In-Memory) ]
```

### Cache Invalidation & Key Formulation
Cache keys incorporate all query dimensions to prevent stale cross-tenant or cross-department leakage:
```
analytics_{category}_{timeRange}_{startDateTicks}_{endDateTicks}_{agentId}_{department}
```
- **TTL Policy:** 60-second sliding expiration.
- **Cache Clearance:** Administrative actions that re-index telemetry or trigger manual sync automatically call `clearApiCache()`.

---

## 4. Progressive Drill-Down Navigation Pathways
Every metric in the analytics layer serves as a gateway to operational root-cause analysis:

```
[ Analytics KPI / Table Row ]
        │
        ├─► Click Agent Name       ──► Navigate to /agents/{id} (Details & Access Matrix)
        ├─► Click Sessions Count    ──► Navigate to /conversations?agentId={id} (Chat Replay Queue)
        ├─► Click Failed Sessions   ──► Navigate to /conversations?agentId={id}&outcome=Failed
        ├─► Click Error Code        ──► Navigate to /observability?searchTerm={errorCode} (Waterfall Trace)
        ├─► Click Model Name        ──► Navigate to /observability?searchTerm={modelName} (Raw LLM Invocations)
        ├─► Click Tool Name         ──► Navigate to /observability?searchTerm={toolName} (Connector Logs)
        └─► Click User Name         ──► Navigate to /conversations?searchTerm={userName} (User Sessions)
```

---

## 5. API Endpoint Contracts

All endpoints are hosted at `/api/v1/analytics/`:

| Endpoint | Query Parameters | Description |
| :--- | :--- | :--- |
| `GET /api/v1/analytics/overview` | `timeRange`, `startDateUtc`, `endDateUtc`, `agentId`, `department` | Executive roll-up combining top KPIs, trends, and all 5 sub-summaries. |
| `GET /api/v1/analytics/agents` | `timeRange`, `startDateUtc`, `endDateUtc`, `agentId`, `department` | Deep agent metrics table, P95 latency, returning users, and department shares. |
| `GET /api/v1/analytics/users` | `timeRange`, `startDateUtc`, `endDateUtc`, `department` | User adoption directory, single vs. multi-agent users, and ranked usage. |
| `GET /api/v1/analytics/models` | `timeRange`, `startDateUtc`, `endDateUtc` | Token consumption, prompt/completion breakdown, and estimated dollar spend. |
| `GET /api/v1/analytics/tools` | `timeRange`, `startDateUtc`, `endDateUtc`, `agentId` | Plugin invocation counts, success ratios, upstream latency, and error codes. |
| `GET /api/v1/analytics/errors` | `timeRange`, `startDateUtc`, `endDateUtc`, `agentId` | Error clustering by code, agent distribution, time-series volume, and severity. |
