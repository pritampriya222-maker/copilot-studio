# Local Development & Engineering Guide

## 1. Prerequisites & Toolchain

To build and run the **Enterprise Agent Governance & Observability Platform** backend locally:
- **.NET SDK**: .NET 8.0 SDK (LTS)
- **Node.js**: v20.x or v22.x LTS (for frontend)
- **Docker & Docker Compose**: Optional. PostgreSQL 16 container (system automatically falls back to In-Memory if Docker/Postgres is offline).
- **PowerShell / Bash**: Modern terminal shell

---

## 2. Configuration System & Environment Variables

The backend is strictly configured via environment variables and does not hardcode any secrets. In local development, the system runs with `MOCK_EXTERNAL_PROVIDERS=true` and requires **zero Microsoft credentials**.

| Environment Variable | Description | Default / Local Development Value |
| :--- | :--- | :--- |
| `MOCK_EXTERNAL_PROVIDERS` | Enables clearly named mock providers (`MockIdentityProvider`, `MockAgentProvider`, etc.) | `true` |
| `DATABASE_CONNECTION_STRING` | PostgreSQL connection string (falls back to In-Memory if unreachable) | `Host=localhost;Port=5432;Database=enterprise_governance_db;Username=postgres;Password=postgrespassword` |
| `ENTRA_TENANT_ID` | Microsoft Entra ID Tenant GUID (optional in mock mode) | `72f988bf-86f1-41af-91ab-2d7cd011db47` |
| `ENTRA_CLIENT_ID` | App Registration Client ID (optional in mock mode) | None required locally |
| `ENTRA_CLIENT_SECRET` | App Registration Client Secret (optional in mock mode) | None required locally |
| `MICROSOFT_GRAPH_BASE_URL` | Microsoft Graph API Base URL | `https://graph.microsoft.com/v1.0` |
| `DATAVERSE_URL` | Copilot Studio Dataverse Organization Service URL | None required locally |
| `COPILOT_PROVIDER_CONFIGURATION` | Custom Copilot Studio connector configuration JSON | None required locally |
| `APPLICATION_INSIGHTS_CONNECTION_STRING` | Azure Application Insights connection string | None required locally |

---

## 3. Local Startup Commands

### Step 1: Set Up Environment (PowerShell)
```powershell
# Ensure .NET 8 SDK and EF tools are in PATH
$env:DOTNET_ROOT = "C:\Users\prita\AppData\Local\Microsoft\dotnet"
$env:PATH = "C:\Users\prita\.dotnet\tools;C:\Users\prita\AppData\Local\Microsoft\dotnet;$env:PATH"
```

### Step 2: Build the Solution
```powershell
dotnet build src/backend/EnterpriseGovernance.sln
```

### Step 3: Run Database Migrations (PostgreSQL)
To generate or apply EF Core migrations:
```powershell
# Generate a migration targeting PostgreSQL
dotnet ef migrations add <MigrationName> --project src/backend/EnterpriseGovernance.Persistence --startup-project src/backend/EnterpriseGovernance.Api

# Update database schema
dotnet ef database update --project src/backend/EnterpriseGovernance.Persistence --startup-project src/backend/EnterpriseGovernance.Api
```

### Step 4: Start the Backend API
```powershell
dotnet run --project src/backend/EnterpriseGovernance.Api --urls "http://localhost:5150"
```
On startup:
- The API auto-detects if PostgreSQL is running on port 5432. If unavailable, it transparently initializes an EF Core In-Memory database.
- The **Deterministic Enterprise Database Seeder** runs, populating:
  - 28 enterprise users across 5 departments
  - 8 Entra security groups
  - 12 realistic Copilot Studio agents
  - Active access and sharing matrix grants
  - 10 multi-turn conversation sessions with hundreds of chat messages
  - Forensic transcripts with masked PII markers
  - Tool execution telemetry (SAP, ServiceNow, etc.)
  - Hourly metric snapshots (latency percentiles, tokens used)
  - Security audit trail events
- Swagger / OpenAPI documentation is hosted at `http://localhost:5150/swagger`.

---

## 4. Running Automated Tests

Run the full automated test suite:
```powershell
dotnet test src/backend/EnterpriseGovernance.sln
```

### Test Coverage Areas
1. **Domain Validation & Ownership**: Verifies ownership invariants (`PrimaryCreator`, `CoOwner`, `TechnicalLead`, `BusinessOwner`), sharing policy consistency, and user/department relationships.
2. **Pagination & Slicing**: Validates `PaginationParams` boundary clamping (max page size 100, min 1), `PagedResult<T>` total pages calculation, and navigation flags (`hasPreviousPage`, `hasNextPage`).
3. **Agent Access Rules**: Evaluates the multi-tiered access matrix (Direct Share, Entra Group Share, Department Share, Tenant-Wide policy).
4. **Authorization Service**: Tests RBAC authority and agent-level access evaluation.
5. **Provider Abstractions**: Verifies contracts and deterministic behaviors for:
   - `MockIdentityProvider` (`IIdentityProvider`)
   - `MockAgentProvider` (`IAgentProvider`)
   - `MockAccessProvider` (`IAccessProvider`)
   - `MockTranscriptProvider` (`ITranscriptProvider`)
   - `MockTelemetryProvider` (`ITelemetryProvider`)
   - `MockAuditProvider` (`IAuditProvider`)
   - `MockAnalyticsProvider` (`IAnalyticsProvider`)

---

## 5. Verifying Representative API Endpoints

Once the API is running on port 5150, run the following verification commands:

### Health Check (with Correlation ID tracing)
```powershell
curl.exe -i -H "X-Correlation-ID: dev-trace-001" http://localhost:5150/health
```

### Agent Catalog (Paged & Filtered)
```powershell
curl.exe -s "http://localhost:5150/api/agents?pageNumber=1&pageSize=3"
```

### Agent Governance & Metadata by ID
```powershell
curl.exe -s "http://localhost:5150/api/agents/f1000000-0000-0000-0000-000000000001"
```

### Agent Access Grants
```powershell
curl.exe -s "http://localhost:5150/api/agents/f1000000-0000-0000-0000-000000000001/access"
```

### Agent Usage Metrics & Latency Snapshots
```powershell
curl.exe -s "http://localhost:5150/api/agents/f1000000-0000-0000-0000-000000000001/usage"
```

### Agent Conversation Sessions
```powershell
curl.exe -s "http://localhost:5150/api/agents/f1000000-0000-0000-0000-000000000001/conversations?pageSize=2"
```

### Conversation Detail & Forensic Transcript
```powershell
curl.exe -s "http://localhost:5150/api/conversations/71000000-0000-0000-0000-000000000001"
```

### Directory Users (Paged)
```powershell
curl.exe -s "http://localhost:5150/api/users?pageSize=3"
```

### User Detail with Assigned Roles
```powershell
curl.exe -s "http://localhost:5150/api/users/a1000000-0000-0000-0000-000000000001"
```

### Security & Governance Audit Log (Paged)
```powershell
curl.exe -s "http://localhost:5150/api/audit?pageSize=5"
```

### Telemetry & Error Diagnostics (Paged)
```powershell
curl.exe -s "http://localhost:5150/api/telemetry?pageSize=5"
```
