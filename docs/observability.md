# Enterprise Observability, Telemetry & Diagnostic Architecture

## 1. Observability Pipeline & Distributed Tracing

The platform links asynchronous events, conversational turns, tool executions, and errors across the Microsoft Copilot Studio ecosystem using standard distributed tracing primitives (W3C TraceContext & OpenTelemetry).

```mermaid
graph LR
    subgraph ClientSession["Chat Client Turn"]
        UserMsg["User Chat Message"] --> BotTurn["Copilot Studio Execution"]
    end

    subgraph DirectLine["Bot Framework / Dataverse"]
        BotTurn --> ConvTranscript["Dataverse: conversationtranscript"]
        BotTurn --> FlowAction["Power Automate / Connector Plugin"]
    end

    subgraph AzureTelemetry["Azure Monitor / App Insights"]
        BotTurn --> AITrace["App Insights: traces & customEvents"]
        FlowAction --> AIDependency["App Insights: dependencies (Tool)"]
        BotTurn --> AIException["App Insights: exceptions (Error)"]
    end

    subgraph GovernanceIngestion["Platform Ingestion Pipeline"]
        ConvTranscript --> IngestTranscript["Transcript Ingestor (PII Redaction)"]
        AITrace --> IngestTelemetry["Telemetry Ingestor (Latency & Topics)"]
        AIDependency --> IngestTool["Tool Invocation Ingestor"]
        AIException --> IngestError["Error Event Ingestor"]
    end

    subgraph CorrelatedStore["Correlated Canonical Storage"]
        IngestTranscript --> DB_Conv["Conversation & Transcript Entity"]
        IngestTelemetry --> DB_Telemetry["TelemetryEvent & MetricSnapshot"]
        IngestTool --> DB_Tool["ToolInvocation Record"]
        IngestError --> DB_Error["ErrorEvent with TraceId"]
    end
```

---

## 2. Distributed Tracing & Correlation Model

To reconstruct the lifecycle of an interaction across disconnected Microsoft telemetry streams:

| Identifier | Source | Purpose |
| :--- | :--- | :--- |
| **`CorrelationId`** | HTTP / DirectLine Header | Passed across all API calls and webhook callbacks to connect the end-user action to backend processing. |
| **`ExternalSessionId`** | Copilot Studio DirectLine | Identifies the conversational multi-turn session in Dataverse (`conversationid`). |
| **`TraceId` (W3C)** | OpenTelemetry / App Insights | 128-bit hex string identifying the distributed trace root across microservices, Azure Functions, and bot turn handlers. |
| **`SpanId` (W3C)** | OpenTelemetry / App Insights | 64-bit hex string identifying a single step (e.g. tool execution, LLM call, DB query). |
| **`SourceTimestampUtc`** | Microsoft Telemetry | Time recorded by Microsoft when the turn or error occurred. |
| **`IngestedAtUtc`** | Our Ingestion Worker | Time our background collector ingested and persisted the event. |

---

## 3. Telemetry Event & Metric Specifications

### 3.1 Telemetry Events (`TelemetryEvent`)
Captures runtime operational signals emitted during bot turns:
- `EventType`: e.g. `TopicTriggered`, `FallbackInvoked`, `ConditionEvaluated`, `GenerativeAnswerGrounded`, `ConversationEscalatedToHuman`.
- `ExecutionDurationMs`: Turn response time from prompt receipt to completion.
- `Severity`: `Verbose`, `Information`, `Warning`, `Error`, `Critical`.
- `PropertiesJson`: Dynamic JSON payload with intent names, confidence scores, and slot values.

### 3.2 Metric Snapshots & Pre-Aggregated Rollups (`MetricSnapshot`)
To guarantee sub-second rendering for executive dashboards over millions of conversations, background aggregators compute rollups at 1-hour and 24-hour granularities:
- `ActiveUsers`: Count of distinct User IDs participating in sessions during the window.
- `TotalConversations`: Count of sessions initiated.
- `TotalMessages`: Inbound + Outbound message turn count.
- `AverageLatencyMs`: Mean turn response latency.
- `P95LatencyMs`: 95th percentile latency (crucial for detecting degraded LLM responsiveness).
- `ErrorRatePercentage`: Percentage of conversations that terminated with an error status.
- `TotalTokensUsed`: Estimated or recorded token count across all turns.

### 3.3 Dependency Calls & Tool Invocations (`ToolInvocation`)
Monitors external actions invoked by the agent:
- `ToolName`: Power Automate Cloud Flow, OpenAPI Plugin, or custom connector name.
- `ToolType`: `PowerAutomateFlow`, `CustomConnector`, `OpenApiPlugin`, `BotAction`.
- `ExecutionTimeMs`: Network and execution time of the external tool.
- `IsSuccess`: Boolean execution status flag.
- `HttpStatus`: HTTP response code (e.g., 200, 400, 500, 504).
- `ErrorMessage`: Error details returned by the connector.
- `RequestPayloadSummary` & `ResponsePayloadSummary`: Redacted input/output summaries.

### 3.4 Knowledge Source Invocations (`KnowledgeSourceInvocation`)
Monitors retrieval augmented generation (RAG) grounding queries:
- `SourceType`: `SharePointSite`, `OneDriveFolder`, `DataverseTable`, `PublicWebsite`, `UploadedFile`.
- `QueryText`: The search phrase sent to the knowledge retriever.
- `DocumentsRetrieved`: Count of candidate grounding chunks returned.
- `ConfidenceScore`: Cosine similarity or relevance score.

### 3.5 Operational Errors (`ErrorEvent`)
Monitors runtime exceptions and failures:
- `ErrorCode`: Standardized taxonomy (`PluginTimeout`, `AuthTokenExpired`, `QuotaExceeded`, `TopicLoopDetected`, `DlpPolicyViolation`).
- `Component`: System part originating the failure (`DialogEngine`, `ConnectorPipeline`, `LlmProvider`, `AuthHandler`).
- `Message`: Human-readable error description.
- `StackTrace`: Raw diagnostic call stack.
- `IsResolved`: Workflow tracking state for operations teams.

---

## 4. Transcript Privacy & PII Redaction Pipeline

Conversation transcripts contain unconstrained employee and customer dialogue. The platform provides an automated two-stage redaction and protection pipeline:

```mermaid
flowchart TD
    RawTranscript[Ingested Raw Transcript from Dataverse] --> RegexScan[PII Detector Engine]
    RegexScan --> MaskEngine[Sanitization & Masking Process]
    MaskEngine --> MaskedTranscript[MaskedTranscriptJson (Default Store)]
    MaskEngine --> RawEncrypted[RawTranscriptJson (Encrypted Store)]
    
    MaskedTranscript --> StandardUI[Standard UI Display (Employees & Leads)]
    RawEncrypted --> RestrictedUI[Unmasked Inspection (Auditors Only)]
    RestrictedUI --> AuditRecord[Log Immutable AuditEvent]
```

1. **Automated PII Detection:**
   - Detects Social Security Numbers (SSN), Credit Card Numbers (PCI), Email Addresses, Phone Numbers, and API Keys / Tokens.
   - Computes `PiiEntitiesCount` and sets `HasPiiDetected = true`.
2. **Dual Representation Storage:**
   - `MaskedTranscriptJson`: Stored with PII tokens replaced (e.g., `[SSN_REDACTED]`, `[CARD_REDACTED]`).
   - `RawTranscriptJson`: Encrypted at the column level.
3. **Strict Inspection Governance:**
   - Default viewer displays the masked transcript.
   - Viewing the raw transcript requires the `ComplianceAuditor` or `GlobalAdmin` role and prompts for an explicit reason.
   - An immutable `AuditEvent` (`action = "TranscriptViewed"`, `metadata.isUnmasked = true`) is generated immediately.

---

## 5. Canonical 13 Telemetry Event Taxonomy & Structured Schema

To eliminate unindexed, arbitrary JSON query bottlenecks, the platform standardizes all runtime, conversational, model, tool, and error signals on **13 canonical event types** with structured relational fields:

| Canonical Event Type | Category | Description | Primary Query Fields |
| :--- | :--- | :--- | :--- |
| **`AGENT_REQUEST`** | Inbound Gateway | Prompt or turn request initiated by user/channel | `DurationMs`, `Channel`, `ClientIpAddress`, `Status` |
| **`AGENT_RESPONSE`** | Outbound Gateway | Final assembled turn answer delivered to client | `DurationMs`, `Status`, `ErrorCode`, `ErrorMessage` |
| **`CONVERSATION_STARTED`**| Session Lifecycle | Initial session creation | `ConversationId`, `Channel`, `UserId` |
| **`CONVERSATION_COMPLETED`**| Session Lifecycle | Session termination / completion | `ConversationId`, `DurationMs`, `Status` |
| **`MESSAGE_SENT`** | Turn Messaging | Individual message bubble dispatched by agent | `ConversationId`, `DurationMs` |
| **`MESSAGE_RECEIVED`** | Turn Messaging | Individual user message received | `ConversationId`, `Channel` |
| **`MODEL_INVOKED`** | Foundation Models | Azure OpenAI / LLM completion inference | `ModelName`, `PromptTokens`, `CompletionTokens`, `TotalTokens`, `DurationMs` |
| **`TOOL_INVOKED`** | Plugins & Connectors | Power Automate Flow, Custom Connector, OpenAPI call | `ToolName`, `ToolType`, `HttpStatusCode`, `DurationMs`, `Status` |
| **`KNOWLEDGE_SOURCE_ACCESSED`** | RAG Grounding | SharePoint, OneDrive, or Dataverse chunk retrieval | `KnowledgeSourceName`, `DurationMs`, `Status` |
| **`DEPENDENCY_CALL`** | Infrastructure | Upstream call to Microsoft Graph, Dataverse TDS, etc. | `DependencyTarget`, `DependencyType`, `HttpStatusCode`, `DurationMs` |
| **`ERROR`** | Diagnostics | Runtime exception or connector fault | `ErrorCode`, `ErrorMessage`, `StackTrace`, `Severity` |
| **`WARNING`** | Diagnostics | Non-fatal condition (rate limits, fallback triggers) | `ErrorCode`, `ErrorMessage`, `Severity` |
| **`SECURITY_EVENT`** | Enterprise Security | DLP violation, SSN masking, unauthorized access | `ClientIpAddress`, `MetadataJson`, `Severity` |

### Correlated Event Waterfall
Events sharing a common `CorrelationId` or `TraceId` form a strict chronological waterfall trace. Operators can navigate from an error directly into its causal tool, knowledge grounding, or model invocation without inspecting raw transcript logs.

---

## 6. Real-Time Telemetry Pipeline & Data Freshness Engine

The platform implements a multi-modal ingestion and delivery pipeline:
1. **Batch Ingestion:** `/api/telemetry/ingest` accepts canonical batches from background ETL workers and mock simulators.
2. **Scheduled Incremental Polling:** Background tasks query provider adapters with a dynamic watermark (`sinceUtc`).
3. **Server-Sent Events (SSE) Streaming:** `/api/telemetry/stream` delivers live events directly to active browser sessions.
4. **Truthful Data Freshness Indicator:**
   - Freshness is computed directly from `LatestEventTimestampUtc`: `DataFreshnessSeconds = UtcNow - LatestEventTimestampUtc`.
   - The UI truthfully reports `Live` (if < 30s) or `Updated Xs ago` / `Updated Xm ago`.
   - The platform **never fabricates synthetic freshness**.

---

## 7. Future Microsoft Telemetry Source Mappings (`UNRESOLVED UNTIL VERIFIED`)

The platform integrates through explicit provider interfaces (`ITelemetryProvider`, `ITranscriptProvider`). The following table catalogues potential upstream Microsoft telemetry sources, their intended internal mapping, and current verification status:

| Potential Microsoft Source | Ingestion Mechanism | Intended Internal Mapping | Status | Technical Blockers / Open Questions |
| :--- | :--- | :--- | :--- | :--- |
| **Copilot Studio Analytics** | Power Platform Admin API / Dataverse exports | Aggregated `MetricSnapshot` | `UNRESOLVED UNTIL VERIFIED` | Latency lag of Copilot Studio native aggregate tables is typically 4-8 hours; insufficient for real-time operations. |
| **Dataverse `conversationtranscript`** | Change Data Capture (CDC) / Polling | `Conversation`, `Transcript`, `ChatMessage` | `UNRESOLVED UNTIL VERIFIED` | Content is serialized in Bot Framework JSON schema; requires validation of tool invocation payload representation across versions. |
| **Azure Application Insights** | Continuous Export / App Insights REST API | `MODEL_INVOKED`, `TOOL_INVOKED`, `ERROR` | `UNRESOLVED UNTIL VERIFIED` | Requires tenant administrator to configure custom telemetry instrumentation key in Copilot Studio bot settings. |
| **Azure Monitor Log Analytics** | Kusto (KQL) Query API | `DEPENDENCY_CALL`, `WARNING` | `UNRESOLVED UNTIL VERIFIED` | Data latency varies by workspace retention tier; throttling limits on high-frequency queries. |
| **Power Platform API / Connectors** | Management Webhooks / Activity Logs | `TOOL_INVOKED` (Flow executions) | `UNRESOLVED UNTIL VERIFIED` | Flow run history API requires per-flow permissions; schema differs between standard connectors and custom connectors. |
| **Microsoft 365 Audit Log (Purview)** | Office 365 Management API | `SECURITY_EVENT`, `AuditEvent` | `UNRESOLVED UNTIL VERIFIED` | Ingestion delay between user action and Purview log availability ranges from 15 minutes to 24 hours. |


---

## 4. Dashboard KPI Contract (Frontend)

The executive dashboard (`/dashboard`) renders each hero KPI with a value, a **period-over-period delta**, a **threshold status** and a trend sparkline.

- **Deltas are never literals.** `src/frontend/src/lib/metrics.ts#periodDelta` compares the last 7 points of the analytics time series against the 7 before them (sum for volumes, mean for rates and latency). When fewer than 14 points exist, no delta is shown rather than an invented one. A backend-supplied `{value, previous, series[]}` contract can replace this later without changing the UI.
- **Thresholds** (`THRESHOLDS` in `metrics.ts`; move to configuration when per-tenant tuning is needed):

| Metric | Watch | Breach |
| :--- | :--- | :--- |
| Failure rate | >= 2% | >= 5% |
| P95 latency | >= 2000 ms | >= 3000 ms |

- **Colour carries meaning only.** Green, amber and red are used for status and for the direction of a delta (whether the change is good or bad for that metric). Neutral data uses the primary hue.
- **Attention strip** items are derived from data (restricted agents with active shares, degraded or critical agents, failure rate over threshold, stale sync) and each deep-links to its filtered page.
- **Charts** use Recharts, wrapped in `src/frontend/src/components/charts/`. Pages must not import Recharts directly.

### 4.1 Shared chart and tile primitives

- `components/TelemetryCharts.tsx` (`SparklineAreaChart`, `BarSeriesChart`, `DonutChart`, `HorizontalBarGauge`, `RadialGauge`) is implemented on Recharts with the shared theme (axes, cursor tooltips, value and percentage legends). Props are stable, so all pages share one look.
- `components/charts/ActivityFailureChart` is the preferred chart for traffic against failures (dashboard, analytics).
- `StatTile` and `KpiCard` share the same flat style. Use `KpiCard` where a trend, threshold status or link is available.
- **No invented values.** Pages must show an empty state or "·" when data is missing, never a plausible fallback number or series.
- Unordered categories use `chartTheme.categorical` (colour-blind-safe), not index-based accent colours.

---

## 5. Metric Definitions (Backend)

Every figure returned by `/api/analytics/*`, `/api/observability/kpis` and `/api/integrations/health` is computed from stored data. No endpoint returns a literal. Shared helpers live in `app/application/metrics.py`.

| Metric | Definition |
| :--- | :--- |
| **Failure rate** | Share of conversations whose status is `ErrorTerminated` or whose outcome is `Failed`, over the selected window. Success rate is `100 - failure rate`. |
| **Latency (avg, P95)** | Over agent chat messages that carry `latency_ms`. P95 uses nearest-rank. `0` when there is no sample. |
| **Sessions / users / messages** | Conversations started in the window, distinct `user_id`s, and the sum of `message_count`. |
| **Tokens** | Sum of `prompt_tokens + completion_tokens` on agent messages that invoked a model. |
| **Estimated spend** | Tokens priced with `MODEL_PRICE_PER_1K` (documented list-price estimates, not billing data). Unknown models use `DEFAULT_PRICE_PER_1K`. |
| **Activity series** | One bucket per UTC day (14 to 90 days) from conversation start times. Days with no activity are zero. |
| **Tool metrics** | From telemetry events that name a tool: invocation count, failures (`Failed`/`Error`), mean and P95 duration. |
| **Per-agent counts and health** | Conversations, distinct users and messages per agent; failure rate over that agent's conversations (`Healthy` up to 2%, `Degraded` up to 5%, otherwise `Critical`). |
| **Data freshness** | Seconds since the most recent successful sync of any enabled integration source; `null` when nothing has synced. |
| **Provider latency** | Mean duration of a provider's completed sync jobs; `null` when it has none. Provider success rate is completed over completed plus failed sync jobs. |

Windows: `1h`, `24h`, `7d`, `30d`, `90d`; `all` and `custom` apply no cutoff. The dashboard KPI tiles use `24h`.

Sparse data is shown as such: period-over-period deltas are omitted when there is no prior window to compare against, and "·" is rendered where a value is unknown.
