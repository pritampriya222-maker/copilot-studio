class Permissions:
    # Agent Management Permissions
    AgentsRead = "agents.read"
    AgentsReadAll = "agents.read_all"
    AgentsCreate = "agents.create"
    AgentsUpdate = "agents.update"
    AgentsDelete = "agents.delete"
    AgentsPublish = "agents.publish"
    AgentsShare = "agents.share"
    AgentsRevokeAccess = "agents.revoke_access"

    # User & Identity Directory Permissions
    UsersRead = "users.read"
    UsersManage = "users.manage"

    # Conversation & Forensic Transcript Permissions
    ConversationsRead = "conversations.read"
    ConversationsReadAll = "conversations.read_all"
    TranscriptsRead = "transcripts.read"
    TranscriptsReadAll = "transcripts.read_all"
    TranscriptsUnmaskPii = "transcripts.unmask_pii"

    # Telemetry & Diagnostics Permissions
    TelemetryRead = "telemetry.read"
    TelemetryReadAll = "telemetry.read_all"

    # Audit & Governance Trail Permissions
    AuditRead = "audit.read"
    AuditReadAll = "audit.read_all"

    # Application RBAC Permissions
    RbacRead = "rbac.read"
    RbacManage = "rbac.manage"

    # Usage & Spend Analytics Permissions
    AnalyticsRead = "analytics.read"
    AnalyticsReadAll = "analytics.read_all"

    # Platform System Administration Permissions
    SystemManage = "system.manage"

    All = [
        (AgentsRead, "Agent", "Read accessible and shared agent catalog metadata"),
        (AgentsReadAll, "Agent", "Read all agent catalog records across the entire enterprise tenant"),
        (AgentsCreate, "Agent", "Register and author new agents in governance catalog"),
        (AgentsUpdate, "Agent", "Update agent metadata, classifications, and governance policies"),
        (AgentsDelete, "Agent", "Decommission or delete agents from governance catalog"),
        (AgentsPublish, "Agent", "Publish agent versions and change lifecycle publication states"),
        (AgentsShare, "Agent", "Grant agent access to individual users, Entra groups, or departments"),
        (AgentsRevokeAccess, "Agent", "Revoke agent access grants from users or groups"),

        (UsersRead, "Identity", "Read synchronized Entra ID corporate users and department hierarchies"),
        (UsersManage, "Identity", "Manage user platform profiles and account status"),

        (ConversationsRead, "Observability", "Read conversation sessions for accessible agents"),
        (ConversationsReadAll, "Observability", "Read all conversation sessions across all agents tenant-wide"),
        (TranscriptsRead, "Observability", "Read forensic transcripts (masked PII) for accessible agents"),
        (TranscriptsReadAll, "Observability", "Read all forensic transcripts (masked PII) across all agents"),
        (TranscriptsUnmaskPii, "Observability", "Compliance override to inspect unmasked dialogue PII with audit logging"),

        (TelemetryRead, "Observability", "Read error events, tool invocations, and latency metrics for accessible agents"),
        (TelemetryReadAll, "Observability", "Read all operational telemetry, diagnostics, and errors across the enterprise"),

        (AuditRead, "Audit", "Read governance audit trail records for accessible resources"),
        (AuditReadAll, "Audit", "Read all immutable security and governance audit logs across tenant"),

        (RbacRead, "Rbac", "Read platform roles, permissions, and Entra group role assignments"),
        (RbacManage, "Rbac", "Create custom roles, assign permissions, and configure role assignments"),

        (AnalyticsRead, "Analytics", "Read model token usage and spend analytics for accessible agents"),
        (AnalyticsReadAll, "Analytics", "Read enterprise-wide token spend, model distribution, and adoption trends"),

        (SystemManage, "System", "Configure external integration connectors, sync schedules, and tenant sharing rules")
    ]
