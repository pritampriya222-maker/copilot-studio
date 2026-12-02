# Canonical Domain Model & Entity Architecture

## 1. Domain Overview & Principles

The canonical internal data model sits strictly between external Microsoft services and our frontend:
```
FRONTEND  <-->  OUR API  <-->  APPLICATION SERVICES  <-->  DOMAIN MODEL  <-->  PROVIDER ADAPTERS  <-->  EXTERNAL CLOUD
```

### Core Data Modeling Principles
1. **Internal Identity Sovereignty:** All internal domain entities use internal `Guid` Primary Keys. Microsoft IDs (Entra Object IDs, Dataverse GUIDs, App Insights IDs) are preserved in dedicated external identifier fields (`ExternalIdentifier`, `ExternalAgentId`, `ExternalEnvironmentId`).
2. **Dual & Triple Timestamps:** Every external or synchronized entity records:
   - `SourceTimestampUtc`: When the event/entity was created or modified in the Microsoft source.
   - `IngestedAtUtc`: When our platform parsed and persisted the record.
   - `LastSyncedAtUtc`: When our sync engine last confirmed consistency.
3. **Correlation & Source Attribution:** Entities capture `CorrelationId`, `TraceId`, `SpanId`, `SourceSystem`, and `IntegrationSourceId`.
4. **Soft Deletion & Tombstones:** Entities implement `ISoftDeletable` (`IsDeleted`, `DeletedAtUtc`, `DeletedBy`) to retain historical integrity for audits and compliance.
5. **Polymorphic Access Principals:** Access control supports individual users, Entra security groups, departments, and tenant-wide grants via a unified `AccessPrincipal` abstraction.

---

## 2. Mermaid Entity Relationship (ER) Diagram

```mermaid
erDiagram
    ORGANIZATION ||--o{ DEPARTMENT : "contains"
    ORGANIZATION ||--o{ USER : "employs"
    ORGANIZATION ||--o{ ENTRA_GROUP : "manages"
    DEPARTMENT ||--o{ USER : "assigns"
    USER ||--o{ USER_ROLE : "has"
    ENTRA_GROUP ||--o{ GROUP_ROLE : "has"
    ROLE ||--o{ ROLE_PERMISSION : "defines"
    PERMISSION ||--o{ ROLE_PERMISSION : "granted_by"
    ROLE ||--o{ USER_ROLE : "assigned_to_user"
    ROLE ||--o{ GROUP_ROLE : "assigned_to_group"

    AGENT_ENVIRONMENT ||--o{ AGENT : "hosts"
    AGENT ||--o{ AGENT_VERSION : "versioned_as"
    AGENT ||--o{ AGENT_OWNER : "owned_by"
    USER ||--o{ AGENT_OWNER : "owns"
    AGENT ||--o{ AGENT_SHARE : "shared_via"
    AGENT ||--o{ AGENT_ACCESS : "materializes_access"
    USER ||--o{ AGENT_ACCESS : "holds_access"

    AGENT ||--o{ CONVERSATION : "records"
    USER ||--o{ CONVERSATION : "participates_in"
    CONVERSATION ||--o{ MESSAGE : "contains"
    CONVERSATION ||--o| TRANSCRIPT : "stores_transcript"
    TRANSCRIPT ||--o| TRANSCRIPT_METADATA : "annotated_by"
    CONVERSATION ||--o{ MODEL_USAGE : "consumes"
    CONVERSATION ||--o{ TOOL_INVOCATION : "triggers"
    AGENT ||--o{ KNOWLEDGE_SOURCE : "queries"

    AGENT ||--o{ TELEMETRY_EVENT : "emits"
    CONVERSATION ||--o{ TELEMETRY_EVENT : "traces"
    AGENT ||--o{ ERROR_EVENT : "logs_error"
    AGENT ||--o{ METRIC_SNAPSHOT : "aggregated_in"
    AGENT ||--o{ AGENT_USAGE : "rolled_up_in"
    USER ||--o{ USER_USAGE : "aggregates"

    INTEGRATION_SOURCE ||--o{ SYNC_JOB : "executes"
    SYNC_JOB ||--o{ SYNC_STATUS : "reports"
    USER ||--o{ AUDIT_EVENT : "acts_as"
    AGENT ||--o{ AUDIT_EVENT : "targeted_by"

    ORGANIZATION {
        uuid Id PK
        string ExternalTenantId
        string DisplayName
        string PrimaryDomain
        timestamptz CreatedAtUtc
    }

    DEPARTMENT {
        uuid Id PK
        uuid OrganizationId FK
        string ExternalDeptId
        string Code
        string Name
        uuid DepartmentHeadUserId FK
    }

    USER {
        uuid Id PK
        uuid OrganizationId FK
        uuid DepartmentId FK
        string ExternalObjectId
        string UserPrincipalName
        string DisplayName
        string Email
        bool AccountEnabled
        timestamptz SourceTimestampUtc
        timestamptz IngestedAtUtc
        timestamptz LastSyncedAtUtc
        bool IsDeleted
    }

    ENTRA_GROUP {
        uuid Id PK
        uuid OrganizationId FK
        string ExternalGroupId
        string DisplayName
        string GroupType
        timestamptz LastSyncedAtUtc
    }

    ROLE {
        uuid Id PK
        string Name
        string Description
        bool IsSystemRole
    }

    PERMISSION {
        uuid Id PK
        string Code
        string Module
        string Description
    }

    ROLE_PERMISSION {
        uuid RoleId PK,FK
        uuid PermissionId PK,FK
        timestamptz AssignedAtUtc
    }

    USER_ROLE {
        uuid Id PK
        uuid UserId FK
        uuid RoleId FK
        timestamptz AssignedAtUtc
    }

    GROUP_ROLE {
        uuid Id PK
        uuid GroupId FK
        uuid RoleId FK
        timestamptz AssignedAtUtc
    }

    AGENT_ENVIRONMENT {
        uuid Id PK
        string ExternalEnvironmentId
        string DisplayName
        string EnvironmentType
        string Region
        bool IsGoverned
    }

    AGENT {
        uuid Id PK
        uuid EnvironmentId FK
        string ExternalAgentId
        string SourceSystem
        string DisplayName
        string Description
        uuid CreatedByUserId FK
        string PublicationStatus
        string DataClassification
        string SharingPolicy
        string ChangeHash
        timestamptz SourceTimestampUtc
        timestamptz IngestedAtUtc
        timestamptz LastSyncedAtUtc
        bool IsDeleted
    }

    AGENT_VERSION {
        uuid Id PK
        uuid AgentId FK
        string ExternalVersionId
        string VersionNumber
        timestamptz PublishedAtUtc
        string Changelog
    }

    AGENT_OWNER {
        uuid Id PK
        uuid AgentId FK
        uuid UserId FK
        string OwnershipType
        timestamptz AssignedAtUtc
    }

    AGENT_SHARE {
        uuid Id PK
        uuid AgentId FK
        uuid SharedByUserId FK
        string PrincipalType
        string PrincipalId
        string PermissionLevel
        timestamptz SharedAtUtc
        timestamptz ExpiresAtUtc
        timestamptz RevokedAtUtc
    }

    AGENT_ACCESS {
        uuid Id PK
        uuid AgentId FK
        uuid UserId FK
        string EffectivePermission
        string GrantedVia
        timestamptz EvaluatedAtUtc
    }

    CONVERSATION {
        uuid Id PK
        uuid AgentId FK
        uuid UserId FK
        string ExternalSessionId
        string CorrelationId
        string Channel
        timestamptz SourceTimestampUtc
        timestamptz IngestedAtUtc
        bigint DurationMs
        int MessageCount
        string Status
    }

    MESSAGE {
        uuid Id PK
        uuid ConversationId FK
        string ExternalMessageId
        string SenderType
        timestamptz SourceTimestampUtc
        timestamptz IngestedAtUtc
        string ContentSnippet
        int TokenCountEstimate
    }

    TRANSCRIPT {
        uuid Id PK
        uuid ConversationId FK
        string ExternalTranscriptId
        jsonb RawTranscriptJson
        jsonb MaskedTranscriptJson
        bool HasPiiDetected
        timestamptz IngestedAtUtc
    }

    TRANSCRIPT_METADATA {
        uuid Id PK
        uuid TranscriptId FK
        int PiiEntitiesCount
        string DetectedTopics
        float SentimentScore
        string Language
    }

    MODEL_USAGE {
        uuid Id PK
        uuid ConversationId FK
        string ModelIdentifier
        int PromptTokens
        int CompletionTokens
        int TotalTokens
        decimal EstimatedCostUsd
        timestamptz RecordedAtUtc
    }

    TOOL_INVOCATION {
        uuid Id PK
        uuid ConversationId FK
        uuid AgentId FK
        string ToolName
        string ToolType
        timestamptz StartedAtUtc
        bigint ExecutionTimeMs
        bool IsSuccess
        string ErrorMessage
    }

    KNOWLEDGE_SOURCE {
        uuid Id PK
        uuid AgentId FK
        string SourceType
        string DisplayName
        string Uri
        bigint QueryCount
        bigint FailureCount
    }

    TELEMETRY_EVENT {
        uuid Id PK
        uuid AgentId FK
        uuid ConversationId FK
        string EventType
        timestamptz SourceTimestampUtc
        timestamptz IngestedAtUtc
        double ExecutionDurationMs
        string Severity
        jsonb PropertiesJson
    }

    ERROR_EVENT {
        uuid Id PK
        uuid AgentId FK
        uuid ConversationId FK
        string ErrorCode
        string Message
        string Component
        timestamptz SourceTimestampUtc
        timestamptz IngestedAtUtc
        bool IsResolved
    }

    METRIC_SNAPSHOT {
        uuid Id PK
        uuid AgentId FK
        timestamptz TimestampUtc
        string TimeGranularity
        int ActiveUsers
        int TotalConversations
        double AverageLatencyMs
        double ErrorRatePercentage
    }

    AUDIT_EVENT {
        uuid Id PK
        timestamptz TimestampUtc
        uuid ActorUserId FK
        string ActorPrincipalName
        string Action
        string Resource
        string ResourceId
        jsonb MetadataJson
    }

    INTEGRATION_SOURCE {
        uuid Id PK
        string ProviderType
        string DisplayName
        bool IsEnabled
        timestamptz LastSuccessfulSyncUtc
        string LastSyncStatus
    }

    SYNC_JOB {
        uuid Id PK
        uuid IntegrationSourceId FK
        string JobType
        timestamptz StartedAtUtc
        timestamptz CompletedAtUtc
        string Status
        int ItemsProcessed
    }
```

---

## 3. Detailed Specification by Bounded Domain

### Domain 1: Identity Context
Maintains synchronized organizational identity from Microsoft Entra ID.

#### `Organization`
- `Id` (Guid, PK)
- `ExternalTenantId` (string, Entra Directory ID)
- `DisplayName` (string)
- `PrimaryDomain` (string)
- `CreatedAtUtc` (DateTimeOffset)

#### `Department`
- `Id` (Guid, PK)
- `OrganizationId` (Guid, FK -> Organization)
- `ExternalDeptId` (string?, M365 department identifier)
- `Code` (string, unique within org, e.g., "FIN")
- `Name` (string)
- `DepartmentHeadUserId` (Guid?, FK -> User)
- `CreatedAtUtc` (DateTimeOffset)

#### `User`
- `Id` (Guid, PK) - Internal sovereign ID
- `OrganizationId` (Guid, FK -> Organization)
- `DepartmentId` (Guid?, FK -> Department)
- `ExternalObjectId` (string, Entra User OID - Unique Index)
- `UserPrincipalName` (string, e.g., user@contoso.com)
- `DisplayName` (string)
- `Email` (string)
- `JobTitle` (string?)
- `AccountEnabled` (bool)
- `SourceTimestampUtc` (DateTimeOffset)
- `IngestedAtUtc` (DateTimeOffset)
- `LastSyncedAtUtc` (DateTimeOffset)
- `IsDeleted` (bool)
- `DeletedAtUtc` (DateTimeOffset?)

#### `EntraGroup` (Group)
- `Id` (Guid, PK)
- `OrganizationId` (Guid, FK -> Organization)
- `ExternalGroupId` (string, Entra Group OID - Unique Index)
- `DisplayName` (string)
- `MailNickname` (string?)
- `GroupType` (enum: `Security`, `Microsoft365`, `Distribution`)
- `SourceTimestampUtc` (DateTimeOffset)
- `IngestedAtUtc` (DateTimeOffset)
- `LastSyncedAtUtc` (DateTimeOffset)
- `IsDeleted` (bool)

---

### Domain 2: Application RBAC Context
Governs administrative and operational capabilities within this application.

#### `Role`
- `Id` (Guid, PK)
- `Name` (string, e.g., `GlobalAdmin`, `ComplianceAuditor`, `DepartmentLead`, `Employee`)
- `Description` (string)
- `IsSystemRole` (bool)

#### `Permission`
- `Id` (Guid, PK)
- `Code` (string, e.g., `agent:view_all`, `observability:view_transcripts`, `audit:read`)
- `Module` (string)
- `Description` (string)

#### `RolePermission`
- `RoleId` (Guid, FK -> Role)
- `PermissionId` (Guid, FK -> Permission)
- `AssignedAtUtc` (DateTimeOffset)

#### `UserRole`
- `Id` (Guid, PK)
- `UserId` (Guid, FK -> User)
- `RoleId` (Guid, FK -> Role)
- `AssignedBy` (string)
- `AssignedAtUtc` (DateTimeOffset)

#### `GroupRole`
Allows assigning an application role to an entire Entra Security Group.
- `Id` (Guid, PK)
- `GroupId` (Guid, FK -> EntraGroup)
- `RoleId` (Guid, FK -> Role)
- `AssignedBy` (string)
- `AssignedAtUtc` (DateTimeOffset)

---

### Domain 3: Agent Management Context
Tracks agents authored and hosted in Microsoft Copilot Studio.

#### `AgentEnvironment` (Environment)
- `Id` (Guid, PK)
- `ExternalEnvironmentId` (string, Dataverse Environment GUID - Unique Index)
- `DisplayName` (string)
- `EnvironmentType` (enum: `Default`, `Production`, `Sandbox`, `Trial`)
- `Region` (string)
- `IsGoverned` (bool)
- `LastSyncedAtUtc` (DateTimeOffset)

#### `Agent`
- `Id` (Guid, PK) - Sovereign internal identifier
- `EnvironmentId` (Guid, FK -> AgentEnvironment)
- `ExternalIdentifier` (string, Copilot Studio Bot GUID)
- `SourceSystem` (string, default "CopilotStudio")
- `DisplayName` (string)
- `Description` (string)
- `CreatedByUserId` (Guid, FK -> User) - **Immutable original author identity**
- `PublicationStatus` (enum: `Draft`, `Published`, `Archived`, `Suspended`)
- `DataClassification` (enum: `Public`, `Internal`, `Confidential`, `Restricted`)
- `SharingPolicy` (enum: `PrivateToOwner`, `SpecificUsersAndGroups`, `DepartmentWide`, `OrganizationWide`)
- `ChangeHash` (string, SHA-256 of external definition for idempotent sync)
- `ExternalVersion` (string?)
- `CreatedAtUtc` (DateTimeOffset) - Original creation timestamp
- `LastModifiedAtUtc` (DateTimeOffset) - Updated when metadata or primary ownership changes
- `SourceTimestampUtc` (DateTimeOffset) - When modified in Copilot Studio
- `IngestedAtUtc` (DateTimeOffset) - When recorded locally
- `LastSyncedAtUtc` (DateTimeOffset) - When last confirmed by sync
- `IsDeleted` (bool)
- `DeletedAtUtc` (DateTimeOffset?)

#### `AgentVersion`
- `Id` (Guid, PK)
- `AgentId` (Guid, FK -> Agent)
- `ExternalVersionId` (string?)
- `VersionNumber` (string, e.g., "1.0.0", "2.4.0")
- `Status` (enum `AgentVersionStatus`: `Draft`, `Active`, `Published`, `Superseded`, `Archived`)
- `CreatedByUserId` (Guid, FK -> User)
- `CreatedAtUtc` (DateTimeOffset)
- `PublishedByUserId` (Guid?, FK -> User)
- `PublishedAtUtc` (DateTimeOffset?)
- `Changelog` (string?)
- `ConfigurationSnapshotJson` (string/jsonb)

#### `AgentOwner`
- `Id` (Guid, PK)
- `AgentId` (Guid, FK -> Agent)
- `UserId` (Guid, FK -> User)
- `OwnershipType` (enum: `PrimaryCreator`, `CoOwner`, `BusinessOwner`, `TechnicalLead`)
- `AssignedAtUtc` (DateTimeOffset)

#### Ownership Architecture & Invariants
1. **Creator Identity Immutability:** `Agent.CreatedByUserId` is established upon agent creation and **must never be altered**. It permanently records the sovereign identity of the employee who authored the agent.
2. **Primary Ownership Role:** The currently responsible operational owner is designated by an `AgentOwner` record with `OwnershipType.PrimaryCreator`.
3. **Audited Ownership Transfer:** When primary ownership is transferred:
   - The existing `PrimaryCreator` record is transitioned to `CoOwner`.
   - The designated recipient is assigned `OwnershipType.PrimaryCreator`.
   - `Agent.LastModifiedAtUtc` is updated to `DateTimeOffset.UtcNow`.
   - `Agent.CreatedByUserId` remains completely unmodified.
   - An immutable `AuditEvent` (`AGENT_OWNERSHIP_TRANSFERRED`) is written to the audit repository with actor identity, previous owner, new owner, and business justification.
4. **Derived Agent Health:**
   - Error Rate $\le 2.0\%$: `Healthy`
   - $2.0\% <$ Error Rate $\le 5.0\%$: `Degraded`
   - Error Rate $> 5.0\%$: `Critical`

---

### Domain 4: Agent Access & Sharing Context
Fine-grained authorization determining which principals can access an agent.

#### Value Object / Concept: `AccessPrincipal`
Represents the target entity receiving access:
- `PrincipalType` (enum: `User`, `EntraGroup`, `Department`, `OrganizationWide`)
- `PrincipalId` (string, User GUID, Group GUID, Department Code, or "TENANT")
- `DisplayName` (string)

#### Value Object: `AccessPermission`
- `PermissionLevel` (enum: `Viewer`, `User`, `Contributor`, `CoOwner`, `Admin`)

#### `AgentShare`
Explicit record of an agent sharing action:
- `Id` (Guid, PK)
- `AgentId` (Guid, FK -> Agent)
- `SharedByUserId` (Guid, FK -> User)
- `PrincipalType` (enum: `User`, `EntraGroup`, `Department`, `OrganizationWide`)
- `PrincipalId` (string)
- `PrincipalDisplayName` (string)
- `PermissionLevel` (enum: `Viewer`, `User`, `Contributor`, `CoOwner`, `Admin`)
- `SharedAtUtc` (DateTimeOffset)
- `ExpiresAtUtc` (DateTimeOffset?)
- `RevokedAtUtc` (DateTimeOffset?)
- `RevokedByUserId` (Guid?, FK -> User)
- `RevocationReason` (string?)

#### Internal Permission Level & Mapping Directives
1. **`USE` (mapped from `PermissionLevel.User` / `PermissionLevel.Viewer`):**
   - Allows end users to invoke the agent, process dialogue turns, and review their own conversation history.
2. **`EDIT` (mapped from `PermissionLevel.Contributor`):**
   - Allows creators/contributors to author topics, ground knowledge sources, and conduct test iterations.
3. **`MANAGE` (mapped from `PermissionLevel.CoOwner` / `PermissionLevel.Admin`):**
   - Grants co-ownership privileges, enabling the principal to share the agent with coworkers, revoke sharing grants, and review telemetry.

#### Access History & Revocation Governance Rules
1. **Non-Destructive Revocation:** When an access grant is revoked, the underlying `AgentShare` record is **never deleted**. It is updated with `RevokedAtUtc = UtcNow`, `RevokedByUserId`, and a mandatory `RevocationReason`.
2. **Audit Trail Completeness:**
   - Every grant creation generates an immutable `AGENT_SHARED` `AuditEvent`.
   - Every grant revocation generates an immutable `AGENT_ACCESS_REVOKED` `AuditEvent`.
3. **Dual Query Views:**
   - Active Grants: Filtered by `RevokedAtUtc == null && (ExpiresAtUtc == null || ExpiresAtUtc > UtcNow)`.
   - Access History: Complete lifecycle view preserving past access, who authorized it, when it expired or was revoked, and the compliance justification.

#### `AgentAccess`
Materialized access cache for fast query resolution:
- `Id` (Guid, PK)
- `AgentId` (Guid, FK -> Agent)
- `UserId` (Guid, FK -> User)
- `EffectivePermission` (enum: `Viewer`, `User`, `Contributor`, `CoOwner`, `Admin`)
- `GrantedVia` (enum: `PrimaryOwner`, `DirectUserShare`, `GroupShare`, `DepartmentShare`, `OrgWidePolicy`)
- `SourceShareId` (Guid?, FK -> AgentShare)
- `EvaluatedAtUtc` (DateTimeOffset)

---

### Domain 5: Usage Context
Aggregates usage volume, user sessions, and AI model consumption.

#### `Conversation` / `Session`
- `Id` (Guid, PK)
- `AgentId` (Guid, FK -> Agent)
- `UserId` (Guid?, FK -> User)
- `ExternalSessionId` (string, DirectLine / Dataverse conversation GUID)
- `CorrelationId` (string)
- `Channel` (string, e.g., "Teams", "WebChat", "M365Copilot")
- `StartedAtUtc` (DateTimeOffset)
- `EndedAtUtc` (DateTimeOffset?)
- `SourceTimestampUtc` (DateTimeOffset)
- `IngestedAtUtc` (DateTimeOffset)
- `DurationMs` (long)
- `MessageCount` (int)
- `Status` (enum: `Active`, `Completed`, `Abandoned`, `ErrorTerminated`)

#### `Message`
- `Id` (Guid, PK)
- `ConversationId` (Guid, FK -> Conversation)
- `ExternalMessageId` (string?)
- `SenderType` (enum: `User`, `Agent`, `System`)
- `SourceTimestampUtc` (DateTimeOffset)
- `IngestedAtUtc` (DateTimeOffset)
- `ContentSnippet` (string, summary/sanitized snippet)
- `TokenCountEstimate` (int?)
- `LatencyMs` (long?)

#### `AgentUsage`
Periodic pre-aggregated roll-up per agent:
- `Id` (Guid, PK)
- `AgentId` (Guid, FK -> Agent)
- `PeriodStartUtc` (DateTimeOffset)
- `PeriodEndUtc` (DateTimeOffset)
- `TotalConversations` (int)
- `UniqueUsers` (int)
- `TotalMessages` (int)
- `TotalTokens` (long)

#### `UserUsage`
Aggregated usage by employee for adoption analysis:
- `Id` (Guid, PK)
- `UserId` (Guid, FK -> User)
- `AgentId` (Guid, FK -> Agent)
- `PeriodDate` (DateOnly)
- `SessionCount` (int)
- `TurnCount` (int)

#### `ModelUsage`
- `Id` (Guid, PK)
- `ConversationId` (Guid, FK -> Conversation)
- `MessageId` (Guid?, FK -> Message)
- `ModelIdentifier` (string, e.g., "gpt-4o")
- `PromptTokens` (int)
- `CompletionTokens` (int)
- `TotalTokens` (int)
- `EstimatedCostUsd` (decimal?)
- `RecordedAtUtc` (DateTimeOffset)

---

### Domain 6: Observability Context
Telemetry, performance metrics, and diagnostic traces.

#### `TelemetryEvent`
- `Id` (Guid, PK)
- `AgentId` (Guid, FK -> Agent)
- `ConversationId` (Guid?, FK -> Conversation)
- `TraceId` (string?)
- `SpanId` (string?)
- `EventType` (string, e.g., `TopicTriggered`, `FallbackInvoked`)
- `SourceTimestampUtc` (DateTimeOffset)
- `IngestedAtUtc` (DateTimeOffset)
- `ExecutionDurationMs` (double)
- `Severity` (enum: `Verbose`, `Information`, `Warning`, `Error`, `Critical`)
- `PropertiesJson` (string/jsonb)

#### `Metric` & `MetricSnapshot`
- `Id` (Guid, PK)
- `AgentId` (Guid?, FK -> Agent, null for global platform rollup)
- `TimestampUtc` (DateTimeOffset)
- `TimeGranularity` (enum: `Hourly`, `Daily`, `Weekly`)
- `ActiveUsers` (int)
- `TotalConversations` (int)
- `AverageLatencyMs` (double)
- `P95LatencyMs` (double)
- `ErrorRatePercentage` (double)
- `TotalTokensUsed` (long)

#### `Trace` & `DependencyCall` (ToolInvocation)
Records external calls executed by the agent:
- `Id` (Guid, PK)
- `ConversationId` (Guid, FK -> Conversation)
- `AgentId` (Guid, FK -> Agent)
- `TraceId` (string?)
- `ToolName` (string, e.g., "CreateServiceTicket")
- `ToolType` (enum: `PowerAutomateFlow`, `CustomConnector`, `OpenApiPlugin`, `BotAction`)
- `StartedAtUtc` (DateTimeOffset)
- `ExecutionTimeMs` (long)
- `IsSuccess` (bool)
- `HttpStatus` (int?)
- `ErrorMessage` (string?)
- `RequestPayloadSummary` (string/jsonb)
- `ResponsePayloadSummary` (string/jsonb)

#### `KnowledgeSourceInvocation`
Tracks knowledge grounding queries:
- `Id` (Guid, PK)
- `AgentId` (Guid, FK -> Agent)
- `ConversationId` (Guid?, FK -> Conversation)
- `SourceType` (enum: `SharePointSite`, `OneDriveFolder`, `DataverseTable`, `PublicWebsite`, `UploadedFile`)
- `QueryText` (string)
- `DocumentsRetrieved` (int)
- `ConfidenceScore` (float?)
- `DurationMs` (long)
- `TimestampUtc` (DateTimeOffset)

#### `ErrorEvent`
- `Id` (Guid, PK)
- `AgentId` (Guid, FK -> Agent)
- `ConversationId` (Guid?, FK -> Conversation)
- `TraceId` (string?)
- `ErrorCode` (string)
- `Message` (string)
- `Component` (string)
- `StackTrace` (string?)
- `SourceTimestampUtc` (DateTimeOffset)
- `IngestedAtUtc` (DateTimeOffset)
- `IsResolved` (bool)

---

### Domain 7: Audit Context
Immutable audit trail capturing all governance and access changes.

#### `AuditEvent`
- `Id` (Guid, PK)
- `TimestampUtc` (DateTimeOffset)
- `ActorUserId` (Guid?, FK -> User)
- `ActorPrincipalName` (string, UPN or system identity)
- `ActorIpAddress` (string)
- `Action` (enum: `AgentCreated`, `AgentArchived`, `SharingCreated`, `SharingRevoked`, `SharingModified`, `PolicyEnforced`, `TranscriptViewed`, `RoleAssigned`, `RoleRevoked`)
- `Resource` (string, e.g., "Agent", "AgentShare", "RoleAssignment")
- `ResourceId` (string, target internal ID)
- `ExternalResourceId` (string?)
- `MetadataJson` (string/jsonb, containing before/after diffs, reason)

---

### Domain 8: Integration Context
Tracks connector configuration, background sync runs, and watermarks.

#### `IntegrationSource`
- `Id` (Guid, PK)
- `ProviderType` (enum: `MockEnterpriseSimulator`, `MicrosoftEntraId`, `CopilotStudioDataverse`, `AzureAppInsights`, `AzureMonitor`, `MicrosoftPurview`)
- `DisplayName` (string)
- `IsEnabled` (bool)
- `EndpointConfigurationJson` (string/jsonb)
- `LastSuccessfulSyncUtc` (DateTimeOffset?)
- `LastSyncStatus` (enum: `Healthy`, `Degraded`, `Failed`, `NeverRun`)

#### `SyncJob`
- `Id` (Guid, PK)
- `IntegrationSourceId` (Guid, FK -> IntegrationSource)
- `JobType` (enum: `IdentitySync`, `AgentCatalogSync`, `TranscriptIngestion`, `TelemetryRollup`, `AuditIngestion`)
- `WatermarkTimestampUtc` (DateTimeOffset?, cursor for incremental sync)
- `StartedAtUtc` (DateTimeOffset)
- `CompletedAtUtc` (DateTimeOffset?)
- `Status` (enum: `Running`, `Completed`, `Failed`, `Cancelled`)
- `ItemsProcessed` (int)
- `ItemsCreated` (int)
- `ItemsUpdated` (int)
- `ItemsUnchanged` (int)
- `ErrorMessage` (string?)

#### `SyncStatus`
Detailed checkpoint record for fine-grained sync status.
- `Id` (Guid, PK)
- `SyncJobId` (Guid, FK -> SyncJob)
- `EntityName` (string, e.g., "User", "Agent", "Transcript")
- `LastProcessedExternalId` (string?)
- `StatusMessage` (string)
- `RecordedAtUtc` (DateTimeOffset)

---

### Domain 9: Transcript Context
Stores multi-turn conversational transcripts and extracted intelligence.

#### `Transcript`
- `Id` (Guid, PK)
- `ConversationId` (Guid, FK -> Conversation - Unique Index)
- `ExternalTranscriptId` (string?, Dataverse `conversationtranscript` GUID)
- `RawTranscriptJson` (string/jsonb, original multi-turn payload)
- `MaskedTranscriptJson` (string/jsonb, PII-redacted sanitized payload)
- `HasPiiDetected` (bool)
- `SourceTimestampUtc` (DateTimeOffset)
- `IngestedAtUtc` (DateTimeOffset)
- `RetentionExpiryUtc` (DateTimeOffset)

#### `TranscriptMetadata`
- `Id` (Guid, PK)
- `TranscriptId` (Guid, FK -> Transcript)
- `PiiEntitiesCount` (int)
- `DetectedTopics` (string/jsonb, array of extracted topic names)
- `SentimentScore` (float?, -1.0 to 1.0)
- `UserSatisfactionRating` (int?, 1-5)
- `Language` (string, e.g., "en-US")
- `AnalyzedAtUtc` (DateTimeOffset)
