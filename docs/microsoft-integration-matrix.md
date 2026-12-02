# Microsoft Integration Capabilities & Architecture Matrix

## 1. Overview & Architectural Directives
This document serves as the authoritative specification for all external Microsoft integrations within the **Enterprise Agent Governance & Observability Platform**.

### Core Rules
- **No Direct Cloud Dependencies in Core Logic:** Core governance, authorization, RBAC, and observability services strictly depend upon formal C# interfaces residing in `EnterpriseGovernance.Application.Common.Interfaces.Providers`.
- **Candid Realism & Zero Hypothetical Endpoints:** We do not invent unsupported Microsoft REST endpoints. Integrations are classified with rigorous verification statuses:
  - **`[VERIFIED]`**: Fully documented in official Microsoft Learn specifications and verified via public APIs.
  - **`[REQUIRES VALIDATION]`**: Supported in principle by Microsoft APIs (e.g. Dataverse tables, Power Platform Admin APIs, App Insights KQL queries), but requires tenant-level verification of licenses, scopes, and schema variants.
  - **`[UNSUPPORTED / UNKNOWN - TO VERIFY]`**: No native public API exposes this directly; requires synthetic proxies, customer-installed bot extensions, or custom App Insights telemetry.
- **Idempotency & External Key Tracking:** All inbound synchronization operations must support external IDs (`externalObjectId`, `externalAgentId`, `externalSessionId`) and source timestamps to prevent duplication and ensure deterministic replays.
- **Dual-Mode Execution:** The platform operates under `PROVIDER_MODE=mock` (default for local test harnesses) and `PROVIDER_MODE=live` (production deployment against live Microsoft cloud services).

---

## 2. Integration Capability Matrix

### 1. Microsoft Entra ID (Authentication & Token Validation)
- **Capability:** Employee Identity Verification & OIDC Authentication
- **Internal Requirement:** Authenticate enterprise employees, validate Entra ID JWT bearer tokens, extract claims (`oid`, `sub`, `upn`, `name`, `email`, `roles`, `groups`), and map them to platform personas and internal user identities.
- **Potential Microsoft Source:** Microsoft Entra ID (formerly Azure Active Directory)
- **API/Product:** OpenID Connect (OIDC) / OAuth 2.0 Token Endpoint & Discovery Document (`https://login.microsoftonline.com/{tenantId}/v2.0/.well-known/openid-configuration`)
- **Authentication:** Public key validation (JWKS) via Microsoft Identity Web / `Microsoft.AspNetCore.Authentication.JwtBearer`
- **Required Permission:** No application permissions required for token validation (uses tenant public keys); scopes requested in token: `openid`, `profile`, `email`, `User.Read`
- **Data Obtained:** External User Object ID (`oid`), User Principal Name (`preferred_username`/`upn`), Display Name (`name`), Primary Email (`email`), Entra App Roles, Tenant ID (`tid`)
- **Refresh Model:** Real-time per request token verification; JWKS signing keys cached in memory with automatic rotation every 24 hours.
- **Real-time Capability:** Yes, sub-millisecond local cryptographic signature and expiry validation.
- **Known Limitation:** Token claims do not reflect real-time group membership changes or user disabling until the access token expires (typically 60-90 minutes) unless Continuous Access Evaluation (CAE) is enabled.
- **Unknowns to Verify:** `[VERIFIED]` Standard Entra ID OIDC claims are verified. `[TO VERIFY]`: Tenant CAE evaluation support for single-tenant multi-department enterprise setups.

---

### 2. Microsoft Graph (Directory, Security Groups & Org Hierarchy)
- **Capability:** User & Group Directory Synchronization
- **Internal Requirement:** Periodically synchronize all corporate users, Entra security groups, group memberships, departments, and manager hierarchies to populate the access matrix and permission checks.
- **Potential Microsoft Source:** Microsoft Graph
- **API/Product:** Microsoft Graph REST API v1.0 (`https://graph.microsoft.com/v1.0/users`, `/groups`, `/directoryObjects`)
- **Authentication:** OAuth 2.0 Client Credentials Grant (`client_credentials`) using Application registration (MSAL .NET)
- **Required Permission:** Application Permissions: `User.Read.All`, `GroupMember.Read.All`, `Directory.Read.All`
- **Data Obtained:**
  - Users: `id` (GUID), `userPrincipalName`, `displayName`, `mail`, `jobTitle`, `department`, `accountEnabled`
  - Groups: `id` (GUID), `displayName`, `mailNickname`, `securityEnabled`, `groupTypes`
  - Memberships: Transitive group member mappings (`/groups/{id}/transitiveMembers`)
- **Refresh Model:** Incremental delta queries (`/users/delta`, `/groups/delta`) run every 15–60 minutes; full reconciliation every 24 hours.
- **Real-time Capability:** Near real-time via Microsoft Graph Change Notifications (webhooks) for user/group modifications (optional).
- **Known Limitation:** Graph delta queries require persisting `@odata.deltaLink`. Large tenants (100k+ users) experience paging bottlenecks and throttling (HTTP 429) if requests exceed Microsoft service limits.
- **Unknowns to Verify:** `[VERIFIED]` Graph `/users` and `/groups` endpoints. `[TO VERIFY]`: Tenant-level webhook ingress firewall requirements and delta token expiration windows (typically 30 days).

---

### 3. Power Platform / Dataverse (Bot Entities & Environment Infrastructure)
- **Capability:** Copilot Studio Bot Catalog & Metadata Ingestion
- **Internal Requirement:** Discover all Copilot Studio agents provisioned across Microsoft Power Platform environments, their metadata, component configurations, lifecycle states, and solution packaging.
- **Potential Microsoft Source:** Microsoft Dataverse / Power Platform Web API
- **API/Product:** Dataverse Web API v9.2 (`https://{org}.api.crm.dynamics.com/api/data/v9.2/`)
- **Authentication:** OAuth 2.0 Client Credentials with resource URL targeting Dataverse environment instance
- **Required Permission:** Application User registered in Dataverse with `System Customizer` or `Read-Only Administrator` security role
- **Data Obtained:**
  - `bot` table: `botid` (GUID), `name`, `schemaname`, `statuscode`, `statecode`, `publishedon`, `versionnumber`, `createdby`, `modifiedby`
  - `botcomponent` table: Components, dialogs, topics, variables, knowledge links
  - `solution` table: Packaging details and managed/unmanaged status
- **Refresh Model:** Polling sync every 10–30 minutes using `modifiedon` timestamp filters; change tracking enabled on `bot` table via Dataverse delta tokens.
- **Real-time Capability:** No native webhook unless Dataverse Webhooks / Azure Service Bus plugins are deployed in the target environment.
- **Known Limitation:** Multi-environment tenants (e.g. Default, Dev, Test, Prod) require individual connection strings or dynamically discovered service URLs per Power Platform environment. API call limits apply (typically 6,000 requests per 5 minutes per user).
- **Unknowns to Verify:** `[REQUIRES VALIDATION]` Direct query on `bot` and `botcomponent` tables is documented, but schema variations between classic Power Virtual Agents and modern unified Copilot Studio bot components require validation in the target tenant.

---

### 4. Microsoft Copilot Studio (Authoring Metadata, Versions & Sharing Grants)
- **Capability:** Agent Authoring Governance & Direct Access Grants
- **Internal Requirement:** Track agent versions, authoring status, publication targets (Teams, Web, DirectLine), and specific security role / sharing assignments performed within Copilot Studio.
- **Potential Microsoft Source:** Copilot Studio Admin APIs & Dataverse Access Rights
- **API/Product:** Power Platform Admin API / Dataverse `PrincipalObjectAccess` (POA) table
- **Authentication:** Service Principal with Power Platform Administrator or Dataverse Read access
- **Required Permission:** `PowerApps.Apps.Read.All` or Dataverse Application User with read rights to `PrincipalObjectAccess` and `bot` tables
- **Data Obtained:** External agent identifiers, publisher identity, sharing records (users and security groups granted authoring/view permissions in the maker studio), channel publication state
- **Refresh Model:** Scheduled batch sync every 15 minutes.
- **Real-time Capability:** Polling only.
- **Known Limitation:** Direct access grants performed via the Copilot Studio Maker portal (Share dialog) write to the internal Dataverse `PrincipalObjectAccess` table, which is heavily indexed and restricted from arbitrary large queries without administrative permissions.
- **Unknowns to Verify:** `[TO VERIFY]` Official public Power Platform API endpoint for direct agent sharing queries vs. reading Dataverse `bot` entity permissions.

---

### 5. Copilot Studio Analytics (Aggregated Sessions, CSAT & Deflection Rates)
- **Capability:** Native Session Analytics & KPI Aggregations
- **Internal Requirement:** Ingest high-level business analytics computed natively by Copilot Studio (total sessions, engaged sessions, resolution rate, escalation rate, abandonment rate, CSAT ratings).
- **Potential Microsoft Source:** Copilot Studio Analytics Export / Power BI Embedded dataset / Dataverse Analytics tables
- **API/Product:** Power Platform Analytics API or Dataverse `conversationtranscript` summary fields
- **Authentication:** Service Principal with Power Platform Reporting reader role
- **Required Permission:** `PowerPlatform.Analytics.Read` or read access to Dataverse reporting entities
- **Data Obtained:** Aggregated session counts (hourly/daily), resolved count, escalated count, CSAT average score, NPS, deflection percentage
- **Refresh Model:** Daily or hourly batch ingestion (Copilot Studio analytics rollups typically compute on a 24-hour cycle).
- **Real-time Capability:** No. Microsoft Copilot Studio native analytics latency is typically 4 to 24 hours behind real time.
- **Known Limitation:** Raw daily aggregates are computed asynchronously by Microsoft's internal reporting pipeline. Real-time observability must rely on Application Insights rather than Copilot Studio native analytics.
- **Unknowns to Verify:** `[TO VERIFY]` Whether Microsoft provides a direct REST API for analytics cards or if ingestion requires Power Platform CoE (Center of Excellence) Starter Kit export pipelines.

---

### 6. Azure Application Insights (Raw Execution Telemetry, Traces & Conversational Turns)
- **Capability:** Real-Time Telemetry & Request Trace Ingestion
- **Internal Requirement:** Collect request-level execution logs, conversational turns, duration, latency percentiles (P50/P95/P99), topic triggering events, and exceptions for deep observability.
- **Potential Microsoft Source:** Azure Application Insights / Azure Monitor Log Analytics
- **API/Product:** Azure Monitor Query REST API / Kusto Query Language (KQL) API (`https://api.applicationinsights.io/v1/apps/{appId}/query` or `https://api.loganalytics.azure.com/v1/workspaces/{workspaceId}/query`)
- **Authentication:** Microsoft Entra ID Token with Azure Resource Manager scope or Application Insights API Key
- **Required Permission:** Azure IAM Role: `Monitoring Reader` or `Log Analytics Reader` on the Application Insights resource
- **Data Obtained:**
  - `requests`: Execution duration, success/failure, response code, operation ID, timestamp
  - `customEvents`: Bot turn events, Topic matched (`TopicName`), Dialog started, Fallback triggered
  - `dependencies`: Outbound HTTP calls, Power Automate connector calls, Dataverse lookups
  - `exceptions`: Unhandled runtime crashes, plugin timeouts, rate limit rejections
- **Refresh Model:** Streaming polling every 30–60 seconds using KQL time-bucket queries (`Timestamp > ago(2m)`).
- **Real-time Capability:** Near real-time (typical ingestion lag in App Insights is 60 to 180 seconds).
- **Known Limitation:** Application Insights KQL query API enforces rate limits (max 200 requests per minute). Querying very large datasets without index optimization causes timeout errors (max 3 minutes execution limit).
- **Unknowns to Verify:** `[VERIFIED]` Azure Monitor KQL REST API is verified. `[TO VERIFY]`: Default telemetry schema emitted by Copilot Studio bot Application Insights diagnostics connector (specifically custom dimensions names: `TurnNumber`, `BotId`, `UserId`).

---

### 7. Azure Monitor (Diagnostic Health, Platform Logs & Alerts)
- **Capability:** Infrastructure Health & Ingestion Pipeline Health
- **Internal Requirement:** Monitor the health of connected Azure resources, query diagnostic platform settings, evaluate ingestion lag, and pull active alert states.
- **Potential Microsoft Source:** Azure Monitor REST API
- **API/Product:** Azure Resource Manager (ARM) & Azure Monitor Metric Alerts API (`https://management.azure.com/subscriptions/{subId}/...`)
- **Authentication:** OAuth 2.0 Client Credentials with ARM scope (`https://management.azure.com/.default`)
- **Required Permission:** Azure IAM Role: `Reader` / `Monitoring Reader` on Resource Group
- **Data Obtained:** Ingestion latency metrics, resource status, platform throttling events, alert rule statuses
- **Refresh Model:** Polling every 5 minutes.
- **Real-time Capability:** 1 to 5 minutes latency.
- **Known Limitation:** ARM APIs enforce subscription-level throttling (12,000 read requests per hour).
- **Unknowns to Verify:** `[VERIFIED]` ARM Diagnostic APIs are verified. `[TO VERIFY]`: Mapping specific Azure Monitor alerts to platform incident states.

---

### 8. Copilot / Agent Insights (Model Tokens, Foundation Model Metrics & Generative AI Observability)
- **Capability:** LLM Model Performance, Token Consumption & Tool Execution Tracking
- **Internal Requirement:** Track foundation model usage (GPT-4o, GPT-3.5 Turbo, Claude), prompt token count, completion token count, generative AI latency, and plugin/tool execution statistics.
- **Potential Microsoft Source:** Copilot Studio Generative Answers Telemetry / Azure OpenAI diagnostic logs
- **API/Product:** App Insights `customEvents` table filtering on `GenerativeAnswersTurn` or Azure OpenAI diagnostic log streams
- **Authentication:** Azure Monitor Log Analytics Reader
- **Required Permission:** `Monitoring Reader` on connected Azure OpenAI / Log Analytics workspace
- **Data Obtained:** Model identifier, prompt tokens, completion tokens, generative duration (ms), grounding source citations, confidence score
- **Refresh Model:** Micro-batch polling every 60 seconds via KQL.
- **Real-time Capability:** Near real-time (2–3 minutes lag).
- **Known Limitation:** Native Copilot Studio currently encapsulates token metrics behind Power Platform Copilot Capacity units. Detailed per-message token counts are only emitted if the agent is configured to log custom telemetry or if using Azure OpenAI Bring-Your-Own-Model.
- **Unknowns to Verify:** `[TO VERIFY]` Official custom dimensions emitted by Copilot Studio for generative answers token counts (`promptTokens`, `completionTokens` vs synthetic estimation).

---

## 3. Idempotency & Data Synchronization Model

```mermaid
flowchart TD
    subgraph ExternalSources["External Microsoft Sources"]
        Entra[Microsoft Entra ID / Graph]
        Dataverse[Power Platform / Dataverse]
        AppInsights[Azure Application Insights]
    end

    subgraph Adapters["Clean Provider Adapters"]
        A_Entra[IEntraProvider / IGraphProvider]
        A_Dataverse[IDataverseProvider / ICopilotAgentProvider]
        A_AppInsights[IApplicationInsightsProvider / IAgentInsightsProvider]
    end

    subgraph SyncService["Idempotent Integration Engine"]
        Engine[IIntegrationSyncService]
        Watermark[Watermark & Change Hash Store]
    end

    subgraph Persistence["Enterprise Governance Database"]
        DB_Agents[Agents Catalog]
        DB_Users[Users & Groups]
        DB_Telemetry[Telemetry & Events]
        DB_Jobs[SyncJobs & Audit Records]
    end

    Entra --> A_Entra
    Dataverse --> A_Dataverse
    AppInsights --> A_AppInsights

    A_Entra --> Engine
    A_Dataverse --> Engine
    A_AppInsights --> Engine

    Engine <--> Watermark
    Engine --> DB_Agents
    Engine --> DB_Users
    Engine --> DB_Telemetry
    Engine --> DB_Jobs
```

### Idempotency Principles
1. **Deterministic External Key Binding:**
   Every synced entity retains its source identifier:
   - `Agent.ExternalIdentifier` $\leftarrow$ Dataverse `bot.botid`
   - `User.ExternalObjectId` $\leftarrow$ Entra ID `user.id`
   - `EntraGroup.ExternalGroupId` $\leftarrow$ Entra ID `group.id`
   - `Conversation.ExternalConversationId` $\leftarrow$ Dataverse `conversationtranscript.conversationid`
   - `TelemetryEvent.CorrelationId` $\leftarrow$ App Insights `operation_Id`

2. **Change Detection via ChangeHash & Watermark:**
   Before updating domain entities, a deterministic SHA-256 hash of the source payload is compared against `Agent.ChangeHash` or record watermark. If unchanged, the item is recorded as `ItemsUnchanged` without generating redundant database writes or audit churn.

3. **Safe Upsert Operations:**
   All ingestion routines perform an atomic check:
   - If entity exists with matching external identifier: Update mutable attributes, bump `SourceTimestampUtc`, preserve internal GUIDs and local governance permissions.
   - If entity does not exist: Create new record, bind external ID, assign default governance profile.

---

## 4. Configuration & Provider Mode Switching

The platform supports two operational modes controlled by `PROVIDER_MODE`:
- `mock`: (Default) Uses zero-cloud, deterministic mock providers. Complete local testability without cloud credentials.
- `live`: Resolves `MicrosoftCloud` adapters backed by MSAL .NET, Microsoft Graph SDK, Dataverse Web API, and Azure Monitor KQL clients.

Configuration schema (`appsettings.json` / Environment variables):

```json
{
  "EnterprisePlatform": {
    "ProviderMode": "mock",
    "EntraTenantId": "contoso.onmicrosoft.com",
    "EntraClientId": "00000000-0000-0000-0000-000000000000",
    "EntraClientSecret": "...",
    "MicrosoftGraphBaseUrl": "https://graph.microsoft.com/v1.0",
    "DataverseUrl": "https://contoso.api.crm.dynamics.com",
    "ApplicationInsightsWorkspaceId": "...",
    "ApplicationInsightsApiKey": "..."
  }
}
```
