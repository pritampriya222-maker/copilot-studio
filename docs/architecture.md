# System Architecture & Canonical Layer Flow

## 1. Executive Summary & Foundational Flow
The **Enterprise Agent Governance & Observability Platform** is a single-tenant enterprise system providing centralized governance, access control, auditability, telemetry aggregation, and operational observability around an organization's **Microsoft Copilot Studio** and **Microsoft Entra ID** ecosystem.

### Canonical Layered Architecture
The frontend and business logic **must never** directly depend on Microsoft APIs or vendor wire formats. The architecture enforces an invariant unidirectional flow:

```
+-------------------------------------------------------------------------+
|                                FRONTEND                                 |
|           Next.js / React / TypeScript / Enterprise Design System       |
+-------------------------------------------------------------------------+
                                     ↓  (HTTPS / REST / JSON / OpenAPI)
+-------------------------------------------------------------------------+
|                                OUR API                                  |
|         ASP.NET Core Web API Controllers & Middleware Pipeline          |
+-------------------------------------------------------------------------+
                                     ↓  (In-Memory Dispatch / CQRS Handlers)
+-------------------------------------------------------------------------+
|                          APPLICATION SERVICES                           |
|       Use Cases, Validation, RBAC Enforcement, Sync Orchestration       |
+-------------------------------------------------------------------------+
                                     ↓  (Aggregates, Invariants, Events)
+-------------------------------------------------------------------------+
|                              DOMAIN MODEL                               |
|        Pure Enterprise Domain Entities, Value Objects, & Rules          |
+-------------------------------------------------------------------------+
                                     ↓  (Provider Interfaces & Port Calls)
+-------------------------------------------------------------------------+
|                           PROVIDER ADAPTERS                             |
|      External Adaptors: Mock Simulator / Future Microsoft Cloud SDKs   |
+-------------------------------------------------------------------------+
                                     ↓  (Network Protocols / Cloud APIs)
+-------------------------------------------------------------------------+
|               MICROSOFT CLOUD / MOCK / FUTURE INTEGRATIONS              |
|        Entra ID, Dataverse, App Insights, Azure Monitor, Purview        |
+-------------------------------------------------------------------------+
```

---

## 2. Mermaid Architecture Diagram

```mermaid
graph TD
    subgraph ClientLayer["Enterprise Browser Client"]
        FE_Admin["Enterprise Admin & Audit Console (Next.js)"]
        FE_Portal["Employee Agent Portal (Next.js)"]
    end

    subgraph ApiLayer["API Layer (ASP.NET Core 8 Web API)"]
        API_Auth["Authentication & Persona Middleware"]
        API_RBAC["Platform RBAC Authorization Handler"]
        API_AgentAuth["Agent Access Enforcement Middleware"]
        API_Controllers["REST Controllers (/api/v1/*)"]
        API_OTel["OpenTelemetry Middleware & Tracing"]
    end

    subgraph AppLayer["Application Services Layer (CQRS / MediatR)"]
        APP_Commands["Command Handlers (Shares, Policies, Sync)"]
        APP_Queries["Query Handlers (Inventory, Transcripts, KPIs)"]
        APP_Validators["FluentValidation Rules"]
        APP_EventBus["Domain Event Dispatcher"]
        APP_Interfaces["Provider Port Interfaces (IIdentity, IAgentCatalog, etc.)"]
    end

    subgraph DomainLayer["Canonical Domain Model (Zero External Dependencies)"]
        DOM_Identity["Identity & Org (User, Dept, Group, Org)"]
        DOM_RBAC["Platform RBAC (Role, Permission, UserRole, GroupRole)"]
        DOM_Agent["Agent Management (Agent, Version, Owner, Environment)"]
        DOM_Access["Agent Access (AgentAccess, AgentShare, Principal)"]
        DOM_Usage["Usage & Transcripts (Conversation, Message, Transcript)"]
        DOM_Obs["Observability (TelemetryEvent, Metric, Trace, ToolInvocation)"]
        DOM_Audit["Audit & Sync (AuditEvent, SyncJob, IntegrationSource)"]
    end

    subgraph PersistenceLayer["Persistence Layer (EF Core + PostgreSQL)"]
        DB_Context["ApplicationDbContext"]
        DB_Postgres[("PostgreSQL Database (Relational + JSONB)")]
    end

    subgraph AdapterLayer["Provider Adapters (Infrastructure Layer)"]
        ADP_Mock["Mock Enterprise Simulator (Deterministic Contoso Org)"]
        ADP_Entra["Microsoft Graph Adapter (Entra ID)"]
        ADP_Dataverse["Dataverse Web API Adapter (Bots & Transcripts)"]
        ADP_AppInsights["App Insights / Azure Monitor Adapter (KQL)"]
        ADP_Purview["Purview / Audit Log Adapter"]
        ADP_Worker["Background Sync Worker (IHostedService)"]
    end

    subgraph ExternalCloud["External Microsoft Cloud (or Mock Boundary)"]
        EXT_Graph["Microsoft Graph API (Users & Groups)"]
        EXT_Dataverse["Dataverse Tables (bot, conversationtranscript)"]
        EXT_AppInsights["Azure Application Insights (Traces & Exceptions)"]
        EXT_Monitor["Azure Monitor (Metrics & Alerts)"]
    end

    FE_Admin -->|JSON over HTTPS| API_Controllers
    FE_Portal -->|JSON over HTTPS| API_Controllers
    API_Controllers --> API_Auth
    API_Auth --> API_RBAC
    API_RBAC --> API_AgentAuth
    API_AgentAuth --> APP_Commands
    API_AgentAuth --> APP_Queries
    APP_Commands --> DOM_DomainEntities["Domain Logic & Entities"]
    APP_Queries --> DB_Context
    DOM_DomainEntities --> DB_Context
    DB_Context --> DB_Postgres

    APP_Commands --> APP_Interfaces
    APP_Interfaces -.->|Implements| ADP_Mock
    APP_Interfaces -.->|Implements| ADP_Entra
    APP_Interfaces -.->|Implements| ADP_Dataverse
    APP_Interfaces -.->|Implements| ADP_AppInsights
    APP_Interfaces -.->|Implements| ADP_Purview
    ADP_Worker --> APP_Commands

    ADP_Entra -.->|OAuth2 / OIDC| EXT_Graph
    ADP_Dataverse -.->|Web API / OData| EXT_Dataverse
    ADP_AppInsights -.->|REST / KQL| EXT_AppInsights
    ADP_Monitor -.->|Metrics API| EXT_Monitor
```

---

## 3. Data Freshness, Timestamps & Attribution Architecture

In an enterprise governance system pulling from asynchronous external providers, the platform strictly records **three independent timestamps** on every ingested entity:

```
Event Occurs in Microsoft Cloud            System Ingests Record             Periodic Sync Evaluates
              │                                      │                                   │
              ▼                                      ▼                                   ▼
┌───────────────────────────┐          ┌───────────────────────────┐       ┌───────────────────────────┐
│     SourceTimestampUtc    │          │      IngestedAtUtc        │       │      LastSyncedAtUtc      │
│  "Microsoft says this     │          │  "Our ingestion pipeline  │       │  "Timestamp of the most   │
│   happened at 10:31:00Z"  │          │   stored it at 10:34:12Z" │       │   recent sync check"      │
└───────────────────────────┘          └───────────────────────────┘       └───────────────────────────┘
```

### 3.1 Freshness Properties
1. **`SourceTimestampUtc` (DateTimeOffset)**: The authoritative timestamp assigned by the source system (e.g., when Copilot Studio finished the conversation, or when Microsoft Graph updated the Entra group).
2. **`IngestedAtUtc` (DateTimeOffset)**: The exact UTC time when our platform processed and persisted the record.
3. **`LastSyncedAtUtc` (DateTimeOffset)**: The timestamp when our background sync worker last checked and confirmed that the record is up to date.
4. **`DataFreshnessLag`**: A computed value (`IngestedAtUtc - SourceTimestampUtc`) exposed in observability dashboards to quantify ingestion latency.

### 3.2 Correlation & Source Attribution
To enable seamless end-to-end tracing across disparate Microsoft services (e.g. connecting a Power Automate failure in App Insights to a specific chat turn in Dataverse):
- **`CorrelationId` (string)**: Global distributed correlation identifier passed across HTTP calls and Bot Framework turns.
- **`ExternalSessionId` (string)**: Microsoft DirectLine / Bot Framework conversation session ID.
- **`TraceId` & `SpanId` (string)**: W3C Trace Context headers correlating with Application Insights telemetry and internal ASP.NET Core OpenTelemetry activities.
- **`SourceSystem` (enum / string)**: The originating system (`CopilotStudio`, `MicrosoftDataverse`, `AzureAppInsights`, `MicrosoftGraph`, `PlatformInternal`, `MockSimulator`).
- **`IntegrationSourceId` (Guid, FK)**: Foreign key to the registered `IntegrationSource` record.
- **`ExternalResourceId` / `ExternalIdentifier` (string)**: The original Microsoft GUID / URI (e.g., Entra User Object ID, Dataverse Bot GUID, App Insights Event ID).

---

## 4. Synchronization, Consistency & Idempotency

External provider data is synchronized into our canonical domain using an **eventual consistency with idempotent reconciliation** pattern:

```mermaid
sequenceDiagram
    autonumber
    participant Worker as SyncWorkerService
    participant Adapter as ProviderAdapter (Mock or MS)
    participant AppSvc as SynchronizationService
    participant DB as PersistenceStore (PostgreSQL)

    Worker->>Adapter: PollRecords(SinceWatermarkUtc)
    Adapter-->>Worker: Return Batch of External DTOs
    Worker->>AppSvc: ProcessIngestionBatch(ExternalDTOs)
    
    loop For Each Ingested Entity
        AppSvc->>DB: Query by (SourceSystem, ExternalIdentifier, EnvironmentId)
        alt Record Does Not Exist
            AppSvc->>DB: Insert New Entity (Generate internal Guid PK)
            AppSvc->>DB: Set IngestedAtUtc, SourceTimestampUtc, ChangeHash
        else Record Exists & ChangeHash Different
            AppSvc->>DB: Update Mutable Fields & Set ModifiedAtUtc
            AppSvc->>DB: Update ChangeHash & LastSyncedAtUtc
        else Record Exists & ChangeHash Identical
            AppSvc->>DB: Touch LastSyncedAtUtc (No write to entity body)
        end
    end
    
    AppSvc->>DB: Update Watermark Timestamp on SyncJob
    AppSvc-->>Worker: Batch Result (Inserted, Updated, Unchanged)
```

### 4.1 Duplicate Prevention
- Internal tables use our own **`Id` (Guid, Primary Key)**.
- A **Unique Composite Index** is enforced on:
  `[SourceSystem, ExternalIdentifier, AgentEnvironmentId]` (where applicable).
- Duplicate ingestions resolve idempotently via upsert semantics based on natural external identifiers.

### 4.2 Change Detection
- Entities store a **`ChangeHash`** (SHA-256 hash of external payload) or **`ExternalETag`**.
- If incoming external data matches the current `ChangeHash`, unnecessary database writes and audit noise are skipped; only `LastSyncedAtUtc` is bumped.

### 4.3 Deletion Handling & Soft Deletion
- **Soft Deletion (`IsDeleted`, `DeletedAtUtc`, `DeletedBy`)**: When an agent or user is removed in Microsoft 365, the entity is marked `IsDeleted = true` in our platform.
- **Historical Integrity**: Transcripts, audit logs, and metrics linked to soft-deleted agents remain preserved for enterprise compliance and historical reporting.
- **Tombstone Reconciliation**: Ingestion sync compares active external keys against known internal keys; records absent from the external source after a configurable grace period (e.g. 7 days) are transitioned to soft-deleted status.
