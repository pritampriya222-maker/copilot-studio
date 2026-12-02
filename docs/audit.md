# Enterprise Audit & Forensic Governance System Architecture

## 1. System Overview & Core Mandate
The **Enterprise Audit System** provides an append-only, tamper-evident governance ledger recording every administrative, security, access control, and observability action across Microsoft Copilot Studio agents within the enterprise.

### Core Architecture Principles:
- **Append-Only Immutability:** Audit records are write-once. Neither standard enterprise users nor administrative operators have permission to alter, truncate, or delete historical audit entries. Immutability is enforced at the database persistence layer.
- **Provider-Agnostic Ledger:** While external Microsoft telemetry and Entra ID audit logs will be ingested via adaptors, internal audit events represent canonical platform operations independent of vendor endpoints.
- **Progressive Forensic Disclosure:** High-level audit logs provide immediate scannability (actor, action, target, severity, source), while forensic drill-down reveals correlation IDs, cryptographic timestamps, and parsed structured metadata payloads.

---

## 2. Canonical Governance & Security Actions
The platform standardizes on 16 canonical audit action categories:

| Action Code | Description | Severity | Target Resource |
| :--- | :--- | :--- | :--- |
| `USER_LOGIN` | User authenticated via Entra ID / Mock SSO session | Information | `IdentitySession` |
| `AGENT_CREATED` | New agent registered or provisioned in inventory | Information | `Agent` |
| `AGENT_UPDATED` | Agent metadata, description, or governance configuration updated | Information | `Agent` |
| `AGENT_DELETED` | Agent decommissioned or marked as deleted | Warning | `Agent` |
| `AGENT_PUBLISHED` | Agent published for enterprise consumption | Information | `Agent` |
| `AGENT_SHARED` | Access granted to individual user, Entra security group, or department | Information | `AgentShare` |
| `AGENT_ACCESS_REVOKED` | Sharing grant explicitly revoked with audit justification | Warning | `AgentShare` |
| `AGENT_OWNER_CHANGED` | Primary ownership reassigned (creator identity preserved) | Warning | `Agent` |
| `AGENT_PERMISSION_CHANGED`| Permission level elevated or reduced on existing share | Warning | `AgentShare` |
| `RBAC_ROLE_CREATED` | New application RBAC role created with permission grants | Information | `Role` |
| `RBAC_ROLE_UPDATED` | Existing RBAC role permissions modified | Warning | `Role` |
| `RBAC_ROLE_ASSIGNED` | RBAC role assigned to user or Entra security group | Warning | `UserRole` / `GroupRole` |
| `RBAC_ROLE_REVOKED` | RBAC role assignment removed from principal | Warning | `UserRole` / `GroupRole` |
| `TRANSCRIPT_VIEWED` | Sensitive or restricted conversation transcript accessed | Warning | `ConversationTranscript` |
| `AGENT_ACCESSED` | End-user interaction session initiated with an agent | Information | `AgentSession` |
| `ADMIN_CONFIGURATION_CHANGED` | Global policy, PII redaction rule, or connector settings modified | Critical | `GovernancePolicy` |

---

## 3. Database-Level Immutability Enforcement
Immutability is enforced directly within `ApplicationDbContext`:

```csharp
private void EnforceAuditImmutability()
{
    var auditEntries = ChangeTracker.Entries<AuditEvent>()
        .Where(e => e.State == EntityState.Modified || e.State == EntityState.Deleted)
        .ToList();

    if (auditEntries.Count > 0)
    {
        throw new InvalidOperationException(
            "Audit records are immutable and append-only. Modifying or deleting audit events is strictly prohibited by enterprise governance policy.");
    }
}
```

Any attempt by application code, ORM queries, or background jobs to modify or remove an `AuditEvent` throws an `InvalidOperationException` and aborts the transaction.

---

## 4. Audit Event Data Contract
Each audit record captures structured forensic metadata:

```typescript
export interface AuditEvent {
  id: string;                      // Unique UUID
  timestampUtc: string;            // ISO 8601 UTC timestamp
  actorUserId?: string;            // Entra user ID / Internal User ID
  actorPrincipalName: string;      // UPN (e.g. sarah.connor@contoso.com)
  actorDisplayName?: string;       // Formatted name
  actorType?: string;              // User | Admin | Auditor | ServicePrincipal | System
  actorIpAddress: string;          // Origin IPv4/IPv6
  action: AuditAction;             // One of the 16 canonical actions
  resource: string;                // Agent | AgentShare | Role | etc.
  resourceId: string;              // Primary key of target resource
  externalResourceId?: string;     // Copilot Studio Bot ID / Entra Group Object ID
  target?: string;                 // Subject of operation (team, recipient, role)
  source?: string;                 // AdminPortal | AuditPipeline | EntraID | PowerPlatform
  correlationId?: string;          // Distributed trace / correlation token
  severity?: string;               // Information | Warning | Critical
  agentId?: string;                // Associated agent UUID
  agentName?: string;              // Associated agent display name
  metadataJson: string;            // Raw JSON string payload
  metadata?: Record<string, string>; // Parsed key-value attributes for UI
}
```

---

## 5. Security & Authorization Model
Access to the audit log is restricted by platform RBAC:
- **`audit.read`**: Allows viewing audit events scoped to agents owned by the user or within their department.
- **`audit.read_all`**: Granted to `GlobalAdmin` and `ComplianceAuditor` roles. Allows querying all tenant-wide audit records across all agents, users, and administrative operations.
- **Standard Users**: Have zero read or query access to the central audit trail.

---

## 6. Audit Retention & Legal Hold Policy (Enterprise Directives)
Rather than hardcoding arbitrary fixed retention windows (e.g. 30 or 90 days), the platform implements an **Enterprise Policy Framework** designed for regulatory compliance (e.g., SOC 2, HIPAA, GDPR, ISO 27001):

1. **Configurable Enterprise Retention:** Retention periods are governed by tenant policies (e.g., default 365 days or 7 years for financial/health sectors) configured in enterprise settings.
2. **Cold Tier Archival:** Audit logs older than the operational hot-storage window are exported to immutable WORM (Write Once, Read Many) cloud storage (e.g., Azure Blob Storage with Immutable Storage policy / Legal Hold enabled).
3. **Legal Hold Enforcement:** Specific agents, conversations, or audit partitions can be flagged for "Legal Hold", suspending all automatic retention pruning until formal legal clearance.
4. **Microsoft Purview Integration Roadmap:** Future phases will synchronize audit events with Microsoft Purview Audit (Premium) via the Office 365 Management Activity API, consolidating copilot governance events into the centralized enterprise SIEM (e.g., Microsoft Sentinel).
