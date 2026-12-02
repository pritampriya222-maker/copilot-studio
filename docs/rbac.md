# Role-Based Access Control (RBAC) & Agent Access Authorization

## 1. Architectural Mandate: Separation of 4 Distinct Concepts

The Enterprise Agent Governance & Observability Platform strictly decouples four distinct security dimensions:

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   1. AUTHENTICATION ("Who are you?")                             │
│                  Microsoft Entra ID (OIDC / JWT Claims / Simulated Headers in Mock)             │
│                                  User ID, UPN, Tenant ID, Entra Groups                           │
└────────────────────────────────────────────────┬─────────────────────────────────────────────────┘
                                                 │
                                                 ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                               2. APPLICATION RBAC ("What can you do globally?")                  │
│       Data-Driven Custom Roles & Permissions (Role, Permission, RolePermission, UserRole, GroupRole)   │
│   Roles: Platform Administrator, Agent Administrator, Agent Owner, Agent User, Auditor           │
│   24 Granular Permissions: agents.read, agents.read_all, rbac.manage, transcripts.unmask_pii...  │
│   *Inherited from Direct UserRoles AND Entra GroupRoles (e.g. SG-All-Contoso-Staff)*              │
└────────────────────────────────┬────────────────────────────────┬────────────────────────────────┘
                                 │                                │
                                 ▼                                ▼
┌──────────────────────────────────────────────┐ ┌─────────────────────────────────────────────────┐
│     3. AGENT OWNERSHIP ("Who created/owns it?") │ │       4. AGENT ACCESS ("Who is it shared with?")   │
│ AgentOwner (PrimaryCreator, CoOwner,         │ │ AgentShare (User, EntraGroup, Department, OrgWide│
│ BusinessOwner, TechnicalLead)                │ │ PermissionLevel: Viewer, User, Contributor,      │
│ Creators have full governance over own agents│ │                  CoOwner, Admin                  │
└──────────────────────────────────────────────┘ └─────────────────────────────────────────────────┘
                                                 │
                                                 ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                              AUTHORITATIVE BACKEND EVALUATION ENGINE                             │
│  IAuthorizationService (HasPermissionAsync, CanUserViewAgentAsync, CanUserShareAgentAsync...)    │
│  Enforced at API Controller boundaries; never reliant on UI client hiding                        │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Canonical Application Roles & 24 Explicit Permissions

Role names are **never hard-coded** in business logic. All authorization decisions evaluate explicit permission strings and ownership relations.

### Canonical Platform Roles

1. **Platform Administrator (`Platform Administrator`):** Complete system administrative capability across all tenant agents, RBAC policies, telemetry, transcripts, and integrations.
2. **Agent Administrator (`Agent Administrator`):** Fleet-wide governance, publishing oversight, sharing audit, and agent management, without RBAC role manipulation.
3. **Agent Owner (`Agent Owner`):** Creation and full management of owned agents, sharing with coworkers/groups, viewing telemetry, and reading own transcripts.
4. **Agent User (`Agent User`):** Default enterprise persona inherited by all employees via `SG-All-Contoso-Staff`. Allows viewing shared agents and participating in conversations.
5. **Auditor (`Auditor`):** Read-only governance oversight, fleet-wide conversation and audit trail inspection, with cryptographic PII unmasking privileges for legal/regulatory discovery.

### Canonical Permission Matrix

| Module | Permission Code | Description | Platform Admin | Agent Admin | Agent Owner | Agent User | Auditor |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Agents** | `agents.read` | View catalog of agents accessible to user | ✅ | ✅ | ✅ | ✅ | ✅ |
| | `agents.read_all` | View all agents across entire tenant fleet | ✅ | ✅ | ❌ | ❌ | ✅ |
| | `agents.create` | Create/register new agents in platform | ✅ | ✅ | ✅ | ❌ | ❌ |
| | `agents.update` | Update agent configuration, tags, metadata | ✅ | ✅ | ✅ (Own) | ❌ | ❌ |
| | `agents.delete` | Delete or unregister agents | ✅ | ✅ | ❌ | ❌ | ❌ |
| | `agents.publish` | Publish agents to enterprise production environments | ✅ | ✅ | ❌ | ❌ | ❌ |
| | `agents.share` | Grant access via users, Entra groups, or depts | ✅ | ✅ | ✅ (Own) | ❌ | ❌ |
| | `agents.revoke_access`| Revoke existing sharing grants | ✅ | ✅ | ✅ (Own) | ❌ | ❌ |
| **Users** | `users.read` | Inspect user directory and employee profiles | ✅ | ✅ | ✅ | ✅ | ✅ |
| | `users.manage` | Manage user metadata and department sync | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Conversations**| `conversations.read` | View conversations for accessible agents | ✅ | ✅ | ✅ | ✅ (Own) | ✅ |
| | `conversations.read_all`| View all conversations across all tenant agents | ✅ | ✅ | ❌ | ❌ | ✅ |
| **Transcripts** | `transcripts.read` | View transcripts for accessible agents/conversations| ✅ | ✅ | ✅ | ❌ | ✅ |
| | `transcripts.read_all` | View all transcripts across tenant | ✅ | ✅ | ❌ | ❌ | ✅ |
| | `transcripts.unmask_pii`| Unmask redacted PII in forensic transcripts | ✅ | ❌ | ❌ | ❌ | ✅ |
| **Telemetry** | `telemetry.read` | View diagnostic errors and tool metrics | ✅ | ✅ | ✅ | ❌ | ✅ |
| | `telemetry.read_all`| View fleet-wide telemetry across all agents | ✅ | ✅ | ❌ | ❌ | ✅ |
| **Audit** | `audit.read` | View security and governance audit logs | ✅ | ✅ | ❌ | ❌ | ✅ |
| | `audit.read_all` | View all compliance and administrative audit trails | ✅ | ✅ | ❌ | ❌ | ✅ |
| **RBAC** | `rbac.read` | View system roles and permission assignments | ✅ | ✅ | ❌ | ❌ | ✅ |
| | `rbac.manage` | Create roles, assign user roles, map group roles | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Analytics** | `analytics.read` | View aggregated usage and token metrics | ✅ | ✅ | ✅ | ❌ | ✅ |
| | `analytics.read_all`| View fleet-wide aggregated analytics | ✅ | ✅ | ❌ | ❌ | ✅ |
| **System** | `system.manage` | Manage connectors, sync triggers, system settings | ✅ | ❌ | ❌ | ❌ | ❌ |

---

## 3. Entra Security Group Inheritance (`GroupRole`)

To eliminate manual per-user role provisioning at enterprise scale, the platform supports mapping Microsoft Entra ID security groups directly to platform application roles:

- `SG-CloudOps-Engineers` $\rightarrow$ `Platform Administrator`
- `SG-Data-Science-AI` $\rightarrow$ `Agent Administrator`
- `SG-Executive-Leadership` $\rightarrow$ `Agent Owner`
- `SG-Legal-Compliance-Auditors` $\rightarrow$ `Auditor`
- `SG-All-Contoso-Staff` $\rightarrow$ `Agent User` *(all Contoso employees inherit basic agent discovery and usage)*

Effective permissions for user $U$ are computed as:

$$\text{EffectivePermissions}(U) = \left( \bigcup_{R \in \text{UserRoles}(U)} \text{Perms}(R) \right) \cup \left( \bigcup_{G \in \text{EntraGroups}(U)} \bigcup_{R \in \text{GroupRoles}(G)} \text{Perms}(R) \right)$$

---

## 4. Agent Access Evaluation Algorithm

When user $U$ attempts action $Action$ on agent $A$:

```
1. Does U possess the tenant-wide bypass permission (e.g. 'agents.read_all' or 'agents.share_all')?
   ├── YES: GRANT
   └── NO: Continue.

2. Does U possess the baseline module permission (e.g. 'agents.read' or 'agents.share')?
   ├── NO: DENY (HTTP 403 Forbidden)
   └── YES: Continue.

3. Is U a registered Owner of Agent A (CreatedByUserId == U.Id or AgentOwner(A.Id, U.Id))?
   ├── YES: GRANT
   └── NO: Continue.

4. Evaluate Active AgentShare Grants:
   Query all non-expired, non-revoked AgentShares for Agent A:
   - Direct User Share: share.PrincipalType == User AND share.PrincipalId == U.Id
   - Organization-Wide Share: share.PrincipalType == OrganizationWide
   - Department Share: share.PrincipalType == Department AND share.PrincipalId == U.DepartmentId
   - Entra Group Share: share.PrincipalType == EntraGroup AND share.PrincipalId IN U.GroupIds
   
   If matching share found with required PermissionLevel:
   ├── YES: GRANT
   └── NO: DENY (HTTP 403 Forbidden)
```

---

## 5. Privilege Escalation Prevention & Verified Scenarios

The backend authorization system is rigorously tested against standard enterprise privilege escalation attacks:

1. **Agent User Attempts to Share Agent (Denied):**
   A consumer with `Agent User` role attempting `POST /api/v1/agents/{id}/share` receives `403 Forbidden: You lack permission to share this agent. Agent sharing requires ownership or 'agents.share' permission.`
2. **Agent Owner Attempts to Modify Another Owner's Agent (Denied):**
   An owner of Agent A attempting `PUT /api/v1/agents/{id}` on Agent B receives `403 Forbidden: Privilege Denied.`
3. **Auditor Attempts to Modify RBAC (Denied):**
   An auditor attempting `POST /api/v1/rbac/roles` or `POST /api/v1/rbac/user-roles` receives `403 Forbidden: Privilege Denied: Modifying RBAC requires 'rbac.manage' permission.`
4. **Normal User Attempts to Access Private Agent (Denied):**
   A standard employee attempting `GET /api/v1/agents/{privateId}` without a share grant receives `403 Forbidden: You do not have permission to view this agent or its configuration.`
5. **Non-Admin Attempts to View All Transcripts (Denied):**
   A user lacking `transcripts.read_all` attempting `GET /api/v1/conversations/{otherUserId}/transcript` receives `403 Forbidden.`
6. **PII Redaction Invariant:**
   `GET /api/v1/conversations/{id}/transcript?unmaskPii=true` will redact `RawTranscriptJson` to `[REDACTED - Requires 'transcripts.unmask_pii' permission]` unless the caller possesses `transcripts.unmask_pii`.
