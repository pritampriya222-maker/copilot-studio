# UI Information Architecture & Interaction Design

## 1. Usability Principles & Navigation Hierarchy

Enterprise dashboards often fail by presenting dozens of unorganized flat menu items. To deliver a fast, professional, and accessible user experience, navigation is structured into **logical operational domains** with contextual role-based filtering:

```mermaid
graph TD
    Root[Enterprise Shell / App Router] --> NavTop[Top Header: Tenant, Global Search, Persona Switcher]
    Root --> NavSide[Primary Sidebar Navigation]

    subgraph SideNavGroupings["Sidebar Navigation Structure"]
        Sec_Core["1. ECOSYSTEM"]
        Sec_Agent["2. AGENT GOVERNANCE"]
        Sec_Obs["3. OBSERVABILITY & FORENSICS"]
        Sec_Gov["4. SECURITY & AUDIT"]
        Sec_Dir["5. DIRECTORY"]
        Sec_Admin["6. PLATFORM SETTINGS"]
    end

    Sec_Core --> Page_Dash["Executive Dashboard (/dashboard)"]
    Sec_Agent --> Page_Agents["Agent Inventory (/agents)"]
    
    Sec_Obs --> Page_Convs["Conversations & Transcripts (/conversations)"]
    Sec_Obs --> Page_Health["Diagnostics & Errors (/diagnostics)"]
    Sec_Obs --> Page_Analytics["Model & Usage Analytics (/analytics)"]

    Sec_Gov --> Page_Shares["Access & Sharing Matrix (/access)"]
    Sec_Gov --> Page_Audit["Audit Trail (/audit)"]

    Sec_Dir --> Page_Users["Users & Departments (/directory/users)"]
    Sec_Dir --> Page_Groups["Entra Groups (/directory/groups)"]

    Sec_Admin --> Page_RBAC["Platform RBAC (/admin/roles)"]
    Sec_Admin --> Page_Sync["Connectors & Sync Status (/settings/connectors)"]
```

---

## 2. Page Hierarchy & Purpose

### 2.1 Executive Dashboard (`/dashboard`)
- **Purpose:** Answers "What is the health and adoption state of our agent ecosystem right now?"
- **Key Modules:**
  - Fleet Summary Ribbon: Total Agents, Published Agents, Active Sessions (24h), P95 Latency (ms), Error Rate (%), Active Shares.
  - 30-Day Activity & Failure Trend Chart.
  - High-Volume / High-Error Agents Leaderboard.
  - Recent Governance & Security Activity Feed.
  - Quick Filter by Department & Environment.

### 2.2 Agent Catalog & Inventory (`/agents`)
- **Purpose:** Complete lifecycle view of all Copilot Studio bots in the tenant.
- **Views & Tabs:**
  - "My Agents" (created/co-owned by current user).
  - "Shared With Me" (explicit user, group, or department shares).
  - "All Agents" (unrestricted view for `GlobalAdmin` and `ComplianceAuditor`).
- **Data Columns:** Name, Status (`Draft`, `Published`), Environment, Classification (`Restricted`, `Internal`, `Public`), Primary Owner, Department, 30d Conversations, Last Modified.
- **Actions:** View Details, Manage Shares, Export Metadata.

### 2.3 Agent Detail Hub (`/agents/[id]`)
A deep-dive tabbed workspace for a single agent:
- **Tab 1: Overview:** Description, External Copilot Studio Bot ID, Dataverse Environment, Classification, Version history, Primary Owner.
- **Tab 2: Access & Sharing:** Current shares list (Users, Entra Groups, Departments), "Share Agent" action modal, revoke button, access expiration dates.
- **Tab 3: Usage & Conversations:** Filtered list of sessions conducted with this agent, turn counts, duration, satisfaction rating.
- **Tab 4: Performance & Latency:** Turn response time percentiles (P50, P90, P95), error breakdown, model token consumption.
- **Tab 5: Tools & Knowledge:** Connected Power Automate flows, plugins, knowledge sources, hit rates, and failure rates.

### 2.4 Conversations & Transcripts (`/conversations`)
- **Purpose:** Investigating individual chat sessions, turn quality, and compliance.
- **Features:**
  - Filter by Date, Agent, Employee UPN, Status (`Active`, `Completed`, `Abandoned`, `Error`), PII Flag, Channel (`Teams`, `WebChat`).
  - Turn-by-turn transcript panel with message bubbles, latency tags, sender indicators (`User`, `Agent`, `System`).
  - Tool Invocation Accordion within turns showing request/response summaries.
  - PII Masking Toggle (masked by default; unmasking requires auditor confirmation and creates an audit record).

### 2.5 Diagnostics & Errors (`/diagnostics`)
- **Purpose:** Operational engineering cockpit for identifying broken connectors, timeout spikes, and failing bots.
- **Features:**
  - Error Incident Log grouped by `ErrorCode` and `Component`.
  - Stack trace viewer with correlated `TraceId` and `SpanId`.
  - Direct deep-link to the affected conversation turn.

### 2.6 Model & Usage Analytics (`/analytics`)
- **Purpose:** Financial, capacity, and adoption intelligence.
- **Features:**
  - Token consumption by model (`gpt-4o`, `gpt-4-turbo`) and department.
  - Estimated enterprise AI spend rollup.
  - User adoption cohorts (daily/weekly active users).

### 2.7 Access & Sharing Matrix (`/access`)
- **Purpose:** Enterprise-wide visibility into who can access which bots.
- **Features:**
  - Matrix view: Agents vs. Departments / Groups.
  - Public / Organization-wide agent policy monitoring.
  - Orphaned agent detector (bots whose creator has left the company).

### 2.8 Governance Audit Trail (`/audit`)
- **Purpose:** Regulatory compliance, forensics, and tamper-evident history.
- **Features:**
  - Searchable audit log: Timestamp, Actor UPN, Action (`SharingCreated`, `SharingRevoked`, `TranscriptViewed`, `PolicyChanged`), Target Resource.
  - Expandable JSON before/after state diff.
  - CSV / JSON export for compliance officers.

### 2.9 Enterprise Directory (`/directory`)
- **Purpose:** Review synced Microsoft Entra users, departments, and security groups used for access control.

### 2.10 Settings & Connectors (`/settings/connectors`)
- **Purpose:** Connector health, manual sync triggers, and watermark inspection.
- **Features:**
  - Connector status cards: Microsoft Graph (Users/Groups), Dataverse (Bots/Transcripts), Azure Monitor (Telemetry).
  - Sync history table with duration, items created/updated, and error logs.
  - Manual "Sync Now" trigger button.

---

## 3. Detailed Drill-Down Flows

### Drill-Down Flow 1: Performance & Conversation Forensic Flow
```
Dashboard
   │ (Click high-traffic or high-latency agent)
   ▼
Agent Detail (/agents/[id])
   │ (Switch to "Usage" tab)
   ▼
Usage & Session List
   │ (Filter by low CSAT score or status = "ErrorTerminated")
   ▼
Conversation Deep Dive (/conversations/[convId])
   │ (Inspect turn-by-turn messages)
   ▼
Message Turn Context
   │ (Expand tool drawer & trace telemetry)
   ▼
Correlated Telemetry & Tool Payloads (TraceId, LatencyMs, Power Automate HTTP 504)
```

### Drill-Down Flow 2: Access & Governance Audit Flow
```
Dashboard
   │ (Click alert: "Restricted Agent shared with external group")
   ▼
Agent Detail (/agents/[id])
   │ (Navigate to "Access & Sharing" tab)
   ▼
Active Shares Table
   │ (Select specific User or Entra Group share)
   ▼
Principal Access Drawer
   │ (Click "View Access History")
   ▼
Filtered Audit Trail (/audit?resourceId=[shareId])
   (Displays who granted access, timestamp, rationale, and previous permission changes)
```

### Drill-Down Flow 3: Operational Error & Root-Cause Flow
```
Dashboard
   │ (Click "High Error Rate" alert badge)
   ▼
Diagnostics Center (/diagnostics)
   │ (Click error group: "PluginTimeout - GetCustomerInvoice")
   ▼
Error Incident Detail
   │ (Inspect error stack trace and affected Agent)
   ▼
Correlated Agent View (/agents/[id])
   │ (Click "View Impacted Conversations")
   ▼
Related Conversation & Trace Session
   (Reveals the exact user input that triggered the failing plugin invocation)
```

---

## 4. UI State Guidelines & Accessibility

1. **Progressive Disclosure:**
   - Summary KPIs are displayed in clear numerical ribbons with trend deltas (+12% vs last week).
   - Complex data structures (JSON payloads, stack traces, full transcripts) are hidden in collapsibles or fly-out side drawers.
2. **State Handling:**
   - **Loading:** Skeleton loaders matching the layout dimensions prevent layout shift (CLS).
   - **Empty States:** Meaningful illustrations, explanations (e.g., "No conversations recorded for this agent in the past 30 days"), and suggested actions (e.g., "Trigger Manual Sync").
   - **Error States:** Distinct inline error banners with retry buttons and actionable messages (e.g., "Unable to reach background sync service. Verify API status.").
3. **Accessibility (WCAG 2.1 AA):**
   - High contrast text conforming to enterprise readability standards.
   - Full keyboard navigation across data tables, tabs, modals, and search inputs.
   - Screen-reader compatible ARIA labels for status badges (`Status: Published`, `Severity: Critical`).
