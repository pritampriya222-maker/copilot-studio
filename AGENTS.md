# Enterprise Agent Governance & Observability Platform - Agent Rules & Architecture Directives

## 1. Project Overview & Core Mandate
This repository houses the **Enterprise Agent Governance & Observability Platform**, a single-tenant enterprise system for organizations utilizing **Microsoft Entra ID** and **Microsoft Copilot Studio**.

### Critical Boundaries
- **Copilot Studio Remains Authoritative for Authoring & Runtime:** The platform **MUST NOT** attempt to replace Microsoft Copilot Studio. Copilot Studio is where employees create, configure, and execute AI agents.
- **Our System is the Governance, Observability, and Access Control Layer:** Our application provides centralized enterprise oversight, inventory, access control, sharing auditability, conversation observability, analytics, and telemetry aggregation.
- **Provider / Adaptor Pattern is Mandatory:** Microsoft services (Entra ID, Copilot Studio, Dataverse, Application Insights, Azure Monitor, Power Platform API) are **external providers**. Core business logic and frontend components **must never** depend directly on Microsoft SDKs or vendor-specific endpoints. All integrations must sit behind explicit provider interfaces.
- **Mock-First Architecture:** Development and local testing must function fully with high-fidelity, deterministic **Mock Providers**. Do not invent unverified Microsoft endpoints. Keep the system fully runnable locally without active Azure/Microsoft cloud credentials.

---

## 2. Architectural Separation of Concerns
The backend follows strict **Clean Architecture** / Hexagonal boundaries:
1. **Domain Layer (`app.domain`)**: Zero external dependencies. Pure enterprise entities, value objects, domain exceptions, and enums.
2. **Application Layer (`app.application`)**: Use-case orchestration, DTOs (Pydantic v2), provider interfaces, and authorization policies.
3. **Infrastructure Layer (`app.infrastructure`)**: External adaptors, notification services, and implementations of external provider interfaces (including Mock and Microsoft implementations).
4. **Persistence Layer (`app.persistence`)**: SQLAlchemy ORM models, repository implementations, SQLite/PostgreSQL configuration, and database seeder.
5. **API Layer (`app.api`)**: FastAPI routers, middleware, authentication handlers, OpenTelemetry instrumentation, and OpenAPI specifications.
6. **Frontend (`src/frontend`)**: Next.js (App Router), React, TypeScript. Clean enterprise dashboard UX, modular UI components, vanilla CSS design tokens. **No direct database or Microsoft API logic.**

---

## 3. Strict Security & Access Principles
- **Authentication != Authorization != Agent Access:**
  - **Authentication ("Who are you?"):** Microsoft Entra ID (OIDC/JWT). In local mock mode, a simulated Entra token generator/header provider.
  - **Platform Authorization ("What can you do in this app?"):** Managed exclusively by our internal Application RBAC system (Roles: e.g., `GlobalAdmin`, `ComplianceAuditor`, `DepartmentLead`, `Employee`).
  - **Agent Access ("Which specific agents can you see/manage?"):** Evaluated via the Agent Access Matrix (Creator/Owner, Individual User Share, Entra Group Share, Department Share, Tenant-wide Share) based on governance permissions.
- **Backend Authority:** Backend authorization is strictly authoritative. Never rely on client-side routing or UI conditional rendering for security enforcement.
- **Zero Secrets in Code:** Configuration and secrets must strictly load from environment variables / user secrets / key vault adaptors.

---

## 4. Coding & Design Directives for Future Agents
1. **Never hardcode hypothetical Microsoft endpoints:** Any Microsoft integration must be backed by official documentation and cataloged in `/docs/integration-strategy.md` with status (`VERIFIED`, `REQUIRES VALIDATION`, or `UNSUPPORTED/UNKNOWN`).
2. **Never clone Microsoft's UI:** Design a clean, unified enterprise administrative dashboard inspired by mature Microsoft enterprise admin centers (e.g., M365 Admin Center, Azure Portal hierarchy, Purview) with modern UX: high information density, progressive disclosure, clean typography, fast navigation, and zero decorative clutter.
3. **Progressive Disclosure:** Do not dump raw transcripts or massive telemetry streams onto overview dashboards. Provide high-level KPIs, summary trends, alert badges, and drill-downs for deep inspection.
4. **Deterministic Seed Data:** Seed datasets must represent realistic enterprise scenarios (departments: Finance, HR, IT, Legal, Engineering; realistic agent lifecycles: draft, published, archived; access shares, conversation sessions, tool invocations, and error events).
5. **Tests & Verification:** Every functional slice must include automated unit/integration tests verifying domain rules, RBAC policies, and mock provider contracts.

---

## 5. Required Documentation
The documentation in `/docs` is authoritative and must be kept up to date:
- `/docs/architecture.md`
- `/docs/domain-model.md`
- `/docs/rbac.md`
- `/docs/integration-strategy.md`
- `/docs/observability.md`
- `/docs/development.md`
