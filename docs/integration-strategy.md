# Microsoft Ecosystem Integration Strategy & Assumptions Matrix

## 1. Core Integration Principles

1. **Decoupled Provider Architecture:**
   The platform never couples domain models, CQRS handlers, or frontend views to Microsoft-specific SDKs or wire formats. All Microsoft interactions are mediated by formal C# interfaces located in `EnterpriseGovernance.Application.Common.Interfaces.Providers`.
2. **Realistic Mock-First Subsystem:**
   Because production Copilot Studio and M365 developer environments are not initially available, a high-fidelity **Mock Provider Suite** is implemented. The mock suite produces realistic, deterministic enterprise data: corporate hierarchies, realistic agent catalogs, conversational dialog sessions, tool invocations, and realistic error distributions.
3. **No Speculative Microsoft APIs:**
   We strictly refrain from inventing hypothetical REST endpoints. Microsoft Copilot Studio and Power Platform APIs have specific documented capabilities and known limitations.
4. **Verification Status Classification:**
   Every Microsoft integration touchpoint is classified as:
   - **`[VERIFIED]`**: Confirmed by official Microsoft Learn documentation and publicly accessible APIs.
   - **`[REQUIRES VALIDATION]`**: Supported in Microsoft documentation (e.g. Dataverse tables, Power Platform Admin APIs, App Insights diagnostic exports) but requires tenant-level verification of permissions, licensing, and schema nuance.
   - **`[UNSUPPORTED / UNKNOWN]`**: No known public REST API exists for direct real-time query; requires synthetic telemetry, custom connector logging, or manual administrative export.

---

## 2. Microsoft Integration Capabilities & Assumptions Matrix

| Capability / Feature | Microsoft Integration Source | Integration Mechanism | Status | Fallback / Mock Behavior |
| :--- | :--- | :--- | :--- | :--- |
| **Employee Authentication** | Microsoft Entra ID | OpenID Connect (OIDC) / OAuth 2.0 Bearer JWT via MSAL | **`[VERIFIED]`** | Local mock bearer token handler simulating Entra claims (`oid`, `upn`, `name`, `email`). |
| **User & Group Directory Sync** | Microsoft Graph API | Graph v1.0 (`/users`, `/groups`, `/groupMemberships`) | **`[VERIFIED]`** | Mock directory generator creating Contoso enterprise org structure with 5 departments and 8 security groups. |
| **Agent Inventory & Catalog** | Power Apps / Copilot Studio APIs | Power Platform Admin API / Dataverse `bot` (`botcomponent`) tables | **`[REQUIRES VALIDATION]`** | Mock agent catalog provider exposing 12 diverse agents (HR, IT, Finance, Legal, Operations). |
| **Agent Publication Status** | Microsoft Dataverse | Querying `bot.statuscode`, `statecode` in Dataverse environment | **`[REQUIRES VALIDATION]`** | Mock agent lifecycle state machine (Draft, Published, Suspended). |
| **Conversation Transcripts** | Microsoft Dataverse | Ingestion from Dataverse `conversationtranscript` table via Web API | **`[REQUIRES VALIDATION]`** | Synthetic transcript generator emitting multi-turn JSON sessions with PII masking indicators. |
| **Near-Real-Time Chat Telemetry** | Azure Application Insights | Ingestion via Application Insights REST API / Azure Monitor Log Analytics workspace queries (KQL) | **`[REQUIRES VALIDATION]`** | Synthetic telemetry stream generating request latency, topic triggers, and conversational turns. |
| **Operational Errors & Exceptions** | Azure Application Insights / Monitor | Kusto (KQL) queries against `exceptions` and `customEvents` tables | **`[REQUIRES VALIDATION]`** | Simulated error engine producing realistic plugin timeouts, rate limits, and fallback executions. |
| **Detailed LLM Model & Token Usage** | Copilot Studio Runtime | *Limited public exposure.* Copilot Studio abstracts raw foundation models. Token metrics require custom App Insights bot telemetry. | **`[UNSUPPORTED / UNKNOWN]`** | Synthetic model usage telemetry estimator based on message lengths and GPT-4o pricing benchmarks. |
| **Tool & Plugin Execution Telemetry** | Power Automate / App Insights | App Insights custom dependencies or Power Automate run history via Cloud Flow Management API | **`[REQUIRES VALIDATION]`** | Synthetic tool invocation generator tracking connector names, execution times, and status codes. |
| **Knowledge Source Indexing Status** | Copilot Studio Knowledge API | Copilot Studio Knowledge ingestion status (SharePoint, Dataverse, Public Web) | **`[REQUIRES VALIDATION]`** | Mock knowledge source registry tracking query hits, last sync times, and source types. |
| **Audit Logs & Sharing Changes** | Microsoft Purview / Power Platform | Office 365 Management Activity API / Power Platform Audit Logs | **`[REQUIRES VALIDATION]`** | Internal immutable audit log table populated on all platform actions + mock connector events. |

---

## 3. Provider Interface Architecture

The platform defines five explicit provider interfaces:

```csharp
namespace EnterpriseGovernance.Application.Common.Interfaces.Providers;

/// <summary>
/// Synchronizes directory users, departments, and Entra security groups.
/// </summary>
public interface IIdentitySyncProvider
{
    Task<IEnumerable<ExternalUserDto>> SyncUsersAsync(CancellationToken cancellationToken);
    Task<IEnumerable<ExternalGroupDto>> SyncGroupsAsync(CancellationToken cancellationToken);
    Task<IEnumerable<ExternalGroupMembershipDto>> SyncGroupMembershipsAsync(CancellationToken cancellationToken);
}

/// <summary>
/// Synchronizes published Copilot Studio agents, versions, and environments.
/// </summary>
public interface IAgentCatalogProvider
{
    Task<IEnumerable<ExternalEnvironmentDto>> GetEnvironmentsAsync(CancellationToken cancellationToken);
    Task<IEnumerable<ExternalAgentMetadataDto>> GetAgentsAsync(string environmentId, CancellationToken cancellationToken);
    Task<ExternalAgentDetailDto?> GetAgentDetailsAsync(string environmentId, string externalAgentId, CancellationToken cancellationToken);
}

/// <summary>
/// Ingests conversation transcripts from Dataverse or conversation storage.
/// </summary>
public interface ITranscriptIngestionProvider
{
    Task<TranscriptIngestionBatchResult> IngestTranscriptsAsync(
        DateTimeOffset sinceUtc, 
        int maxBatchSize, 
        CancellationToken cancellationToken);
}

/// <summary>
/// Ingests operational telemetry, latency distributions, and runtime errors from Azure Monitor / App Insights.
/// </summary>
public interface ITelemetrySyncProvider
{
    Task<IEnumerable<ExternalTelemetryEventDto>> GetTelemetryEventsAsync(
        DateTimeOffset fromUtc, 
        DateTimeOffset toUtc, 
        CancellationToken cancellationToken);

    Task<IEnumerable<ExternalErrorEventDto>> GetErrorEventsAsync(
        DateTimeOffset fromUtc, 
        DateTimeOffset toUtc, 
        CancellationToken cancellationToken);

    Task<MetricRollupDto> GetEcosystemMetricsRollupAsync(
        DateTimeOffset fromUtc, 
        DateTimeOffset toUtc, 
        CancellationToken cancellationToken);
}

/// <summary>
/// Ingests tenant compliance and administrative audit logs from Power Platform / Purview.
/// </summary>
public interface IAuditLogSyncProvider
{
    Task<IEnumerable<ExternalAuditRecordDto>> GetAuditRecordsAsync(
        DateTimeOffset sinceUtc, 
        CancellationToken cancellationToken);
}
```

---

## 4. Configuration & Provider Switching

The active provider implementation is managed cleanly via configuration (`appsettings.json`):

```json
{
  "Integration": {
    "ProviderMode": "Mock", // Options: "Mock", "MicrosoftCloud"
    "MockSettings": {
      "SimulationSpeed": "RealTime",
      "SeedProfile": "ContosoEnterprise",
      "GenerateLiveTelemetry": true
    },
    "MicrosoftCloud": {
      "TenantId": "",
      "ClientId": "",
      "ClientSecret": "",
      "DataverseServiceUri": "",
      "AppInsightsWorkspaceId": ""
    }
  }
}
```

Dependency injection selectively registers the appropriate provider:

```csharp
if (builder.Configuration.GetValue<string>("Integration:ProviderMode") == "MicrosoftCloud")
{
    builder.Services.AddMicrosoftCloudIntegration(builder.Configuration);
}
else
{
    builder.Services.AddMockEnterpriseIntegration(builder.Configuration);
}
```

This guarantees 100% decoupling: the application runs completely independently without cloud credentials, while preserving seamless pluggability for live enterprise deployment.
