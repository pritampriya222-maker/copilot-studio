# Enterprise Agent Governance & Observability Platform - Customization Rules

## Critical Constraints & Non-Negotiables
1. **Separation of Concerns:**
   - Microsoft Copilot Studio is external. The platform does NOT author or execute agents.
   - Core domain logic has NO dependency on Microsoft SDKs or external REST APIs.
   - All Microsoft interactions occur through provider interfaces (`IIdentitySyncProvider`, `IAgentCatalogProvider`, `ITelemetrySyncProvider`, `ITranscriptIngestionProvider`, `IAuditLogSyncProvider`).
   - Mock implementations MUST exist alongside any real provider implementations.
2. **Security & Access Separation:**
   - Entra ID handles user authentication only.
   - Platform RBAC controls internal system roles and admin privileges.
   - Agent Access Engine computes agent visibility and share permissions based on ownership, explicit user shares, Entra group shares, and department shares.
3. **Frontend Rules:**
   - Built with Next.js (App Router), React, TypeScript.
   - Modern, fast, accessible, enterprise aesthetic with progressive disclosure.
   - No direct database access or mock data generation inside UI components; all data must flow through the API client.
4. **Backend Rules:**
   - ASP.NET Core Clean Architecture (.NET 8 LTS).
   - EF Core with PostgreSQL.
   - MediatR CQRS or explicit service handlers with FluentValidation.
   - Structured logging with OpenTelemetry trace identifiers.
5. **No Speculative Microsoft APIs:**
   - Do not hallucinate public APIs for Copilot Studio features. If unverified, mark as `REQUIRES VALIDATION` or `UNSUPPORTED/UNKNOWN` in `/docs/integration-strategy.md` and use the mock provider.
