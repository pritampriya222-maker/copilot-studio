import json
import uuid
from datetime import datetime, timezone, timedelta
from sqlalchemy.orm import Session

from app.persistence.models import (
    OrganizationModel, DepartmentModel, UserModel, EntraGroupModel,
    RoleModel, PermissionModel, RolePermissionModel, UserRoleModel, GroupRoleModel,
    AgentEnvironmentModel, AgentModel, AgentOwnerModel, AgentVersionModel, AgentShareModel,
    ConversationModel, ChatMessageModel, TranscriptModel, ErrorEventModel, TelemetryEventModel,
    AuditEventModel, IntegrationSourceModel, SyncJobModel
)
from app.domain.permissions import Permissions
from app.domain.enums import (
    PublicationStatus, DataClassification, SharingPolicy, EnvironmentType,
    OwnershipType, AgentVersionStatus, PrincipalType, PermissionLevel,
    ConversationStatus, ConversationOutcome, SenderType, TelemetryEventType,
    TelemetrySeverity, ProviderType, SyncStatusType, JobStatusType
)

def seed_database(db: Session):
    # Check if already seeded
    if db.query(OrganizationModel).first():
        return

    now = datetime.now(timezone.utc)

    # 1. Organization
    org_id = "o1000000-0000-0000-0000-000000000001"
    org = OrganizationModel(
        id=org_id,
        external_tenant_id="contoso.onmicrosoft.com",
        display_name="Contoso Corporation",
        primary_domain="contoso.com",
        created_at_utc=now
    )
    db.add(org)

    # 2. Departments
    dept_fin = DepartmentModel(id="d1000000-0000-0000-0000-000000000001", organization_id=org_id, code="FIN", name="Finance & Procurement", created_at_utc=now)
    dept_hr  = DepartmentModel(id="d1000000-0000-0000-0000-000000000002", organization_id=org_id, code="HR", name="Human Resources", created_at_utc=now)
    dept_it  = DepartmentModel(id="d1000000-0000-0000-0000-000000000003", organization_id=org_id, code="IT", name="Information Technology", created_at_utc=now)
    dept_leg = DepartmentModel(id="d1000000-0000-0000-0000-000000000004", organization_id=org_id, code="LEGAL", name="Legal & Compliance", created_at_utc=now)
    dept_eng = DepartmentModel(id="d1000000-0000-0000-0000-000000000005", organization_id=org_id, code="ENG", name="Engineering & Product", created_at_utc=now)

    for d in [dept_fin, dept_hr, dept_it, dept_leg, dept_eng]:
        db.add(d)

    # 3. Permissions
    perm_map = {}
    for code, module, desc in Permissions.All:
        p = PermissionModel(id=str(uuid.uuid4()), code=code, module=module, description=desc, created_at_utc=now)
        db.add(p)
        perm_map[code] = p

    db.flush()

    # 4. Roles
    role_admin = RoleModel(id="r1000000-0000-0000-0000-000000000001", name="GlobalAdmin", description="Full administrative authority across platform and fleet", is_system_role=True, created_at_utc=now)
    role_audit = RoleModel(id="r1000000-0000-0000-0000-000000000002", name="ComplianceAuditor", description="Audit logs, telemetry, and compliance investigation access", is_system_role=True, created_at_utc=now)
    role_lead  = RoleModel(id="r1000000-0000-0000-0000-000000000003", name="DepartmentLead", description="Departmental agent management, sharing, and analytics", is_system_role=True, created_at_utc=now)
    role_emp   = RoleModel(id="r1000000-0000-0000-0000-000000000004", name="Employee", description="Standard employee access to shared agents and own sessions", is_system_role=True, created_at_utc=now)

    for r in [role_admin, role_audit, role_lead, role_emp]:
        db.add(r)
    db.flush()

    # Map permissions to roles
    for code, perm in perm_map.items():
        db.add(RolePermissionModel(role_id=role_admin.id, permission_id=perm.id))

    audit_codes = [Permissions.AgentsReadAll, Permissions.UsersRead, Permissions.ConversationsReadAll, Permissions.TranscriptsReadAll, Permissions.TranscriptsUnmaskPii, Permissions.TelemetryReadAll, Permissions.AuditReadAll, Permissions.AnalyticsReadAll]
    for code in audit_codes:
        if code in perm_map:
            db.add(RolePermissionModel(role_id=role_audit.id, permission_id=perm_map[code].id))

    lead_codes = [Permissions.AgentsRead, Permissions.AgentsCreate, Permissions.AgentsUpdate, Permissions.AgentsPublish, Permissions.AgentsShare, Permissions.UsersRead, Permissions.ConversationsRead, Permissions.TranscriptsRead, Permissions.TelemetryRead, Permissions.AnalyticsRead]
    for code in lead_codes:
        if code in perm_map:
            db.add(RolePermissionModel(role_id=role_lead.id, permission_id=perm_map[code].id))

    emp_codes = [Permissions.AgentsRead, Permissions.ConversationsRead, Permissions.TranscriptsRead]
    for code in emp_codes:
        if code in perm_map:
            db.add(RolePermissionModel(role_id=role_emp.id, permission_id=perm_map[code].id))

    # 5. Users
    u1 = UserModel(id="u1000000-0000-0000-0000-000000000001", organization_id=org_id, department_id=dept_it.id, external_identifier="81000000-0000-0000-0000-000000000001", user_principal_name="sarah.connor@contoso.com", display_name="Sarah Connor", email="sarah.connor@contoso.com", job_title="Chief Information Security Officer", created_at_utc=now)
    u2 = UserModel(id="u1000000-0000-0000-0000-000000000002", organization_id=org_id, department_id=dept_it.id, external_identifier="81000000-0000-0000-0000-000000000002", user_principal_name="alex.johnson@contoso.com", display_name="Alex Johnson", email="alex.johnson@contoso.com", job_title="Lead AI Architect", created_at_utc=now)
    u3 = UserModel(id="u1000000-0000-0000-0000-000000000003", organization_id=org_id, department_id=dept_fin.id, external_identifier="81000000-0000-0000-0000-000000000003", user_principal_name="david.miller@contoso.com", display_name="David Miller", email="david.miller@contoso.com", job_title="Financial Systems Analyst", created_at_utc=now)
    u4 = UserModel(id="u1000000-0000-0000-0000-000000000004", organization_id=org_id, department_id=dept_leg.id, external_identifier="81000000-0000-0000-0000-000000000004", user_principal_name="elena.rostova@contoso.com", display_name="Elena Rostova", email="elena.rostova@contoso.com", job_title="Lead Compliance Auditor", created_at_utc=now)
    u5 = UserModel(id="u1000000-0000-0000-0000-000000000005", organization_id=org_id, department_id=dept_hr.id, external_identifier="81000000-0000-0000-0000-000000000005", user_principal_name="marcus.vance@contoso.com", display_name="Marcus Vance", email="marcus.vance@contoso.com", job_title="VP of Human Resources", created_at_utc=now)
    u6 = UserModel(id="u1000000-0000-0000-0000-000000000006", organization_id=org_id, department_id=dept_it.id, external_identifier="81000000-0000-0000-0000-000000000006", user_principal_name="rachel.chen@contoso.com", display_name="Rachel Chen", email="rachel.chen@contoso.com", job_title="IT Support Specialist", created_at_utc=now)
    u7 = UserModel(id="u1000000-0000-0000-0000-000000000007", organization_id=org_id, department_id=dept_fin.id, external_identifier="81000000-0000-0000-0000-000000000007", user_principal_name="james.wilson@contoso.com", display_name="James Wilson", email="james.wilson@contoso.com", job_title="Procurement Officer", created_at_utc=now)

    for u in [u1, u2, u3, u4, u5, u6, u7]:
        db.add(u)

    db.flush()

    # User Roles
    db.add(UserRoleModel(id=str(uuid.uuid4()), user_id=u1.id, role_id=role_admin.id, assigned_by="System"))
    db.add(UserRoleModel(id=str(uuid.uuid4()), user_id=u2.id, role_id=role_lead.id, assigned_by="System"))
    db.add(UserRoleModel(id=str(uuid.uuid4()), user_id=u3.id, role_id=role_lead.id, assigned_by="System"))
    db.add(UserRoleModel(id=str(uuid.uuid4()), user_id=u4.id, role_id=role_audit.id, assigned_by="System"))
    db.add(UserRoleModel(id=str(uuid.uuid4()), user_id=u5.id, role_id=role_lead.id, assigned_by="System"))
    db.add(UserRoleModel(id=str(uuid.uuid4()), user_id=u6.id, role_id=role_emp.id, assigned_by="System"))
    db.add(UserRoleModel(id=str(uuid.uuid4()), user_id=u7.id, role_id=role_emp.id, assigned_by="System"))

    # 6. Entra Groups
    g_all = EntraGroupModel(id="b1000000-0000-0000-0000-000000000008", organization_id=org_id, external_identifier="group-all-staff", display_name="SG-All-Contoso-Staff", mail_nickname="allstaff", group_type="Security", member_count=1450, created_at_utc=now)
    g_it  = EntraGroupModel(id="b1000000-0000-0000-0000-000000000001", organization_id=org_id, external_identifier="group-it-admin", display_name="SG-IT-Admin-Team", mail_nickname="itadmin", group_type="Security", member_count=28, created_at_utc=now)
    g_fin = EntraGroupModel(id="b1000000-0000-0000-0000-000000000002", organization_id=org_id, external_identifier="group-fin-approvers", display_name="SG-Finance-Approvers", mail_nickname="finapprovers", group_type="Security", member_count=14, created_at_utc=now)
    g_aud = EntraGroupModel(id="b1000000-0000-0000-0000-000000000004", organization_id=org_id, external_identifier="group-compliance", display_name="SG-Compliance-Officers", mail_nickname="compliance", group_type="Security", member_count=8, created_at_utc=now)

    for g in [g_all, g_it, g_fin, g_aud]:
        db.add(g)

    # 7. Environments
    env_prod = AgentEnvironmentModel(id="e1000000-0000-0000-0000-000000000001", external_environment_id="env-prod-001", display_name="Contoso Production Environment", environment_type=EnvironmentType.Production.value, region="us-east", is_governed=True, created_at_utc=now)
    env_sand = AgentEnvironmentModel(id="e1000000-0000-0000-0000-000000000002", external_environment_id="env-sand-001", display_name="Innovation Sandbox", environment_type=EnvironmentType.Sandbox.value, region="us-west", is_governed=True, created_at_utc=now)

    db.add(env_prod)
    db.add(env_sand)
    db.flush()

    # 8. Agents
    ag1 = AgentModel(
        id="ag-10000000-0000-0000-0000-000000000001",
        environment_id=env_prod.id,
        external_identifier="bot-it-support-001",
        display_name="IT Support Assistant",
        description="Automated enterprise IT helpdesk assistant providing password resets, VPN troubleshooting, and software provisioning.",
        created_by_user_id=u2.id,
        publication_status=PublicationStatus.Published.value,
        data_classification=DataClassification.Internal.value,
        sharing_policy=SharingPolicy.OrganizationWide.value,
        external_version="v2.4.0",
        created_at_utc=now - timedelta(days=120)
    )
    ag2 = AgentModel(
        id="ag-10000000-0000-0000-0000-000000000002",
        environment_id=env_prod.id,
        external_identifier="bot-finance-procure-002",
        display_name="Finance Procurement Bot",
        description="Assists employees with SAP purchase order requisitions, vendor status inquiries, and invoice clearance workflows.",
        created_by_user_id=u3.id,
        publication_status=PublicationStatus.Published.value,
        data_classification=DataClassification.Confidential.value,
        sharing_policy=SharingPolicy.DepartmentWide.value,
        external_version="v1.8.2",
        created_at_utc=now - timedelta(days=90)
    )
    ag3 = AgentModel(
        id="ag-10000000-0000-0000-0000-000000000003",
        environment_id=env_prod.id,
        external_identifier="bot-hr-onboarding-003",
        display_name="HR Policy & Onboarding Guide",
        description="Guides new hires through benefit selection, corporate policy questions, and PTO management.",
        created_by_user_id=u5.id,
        publication_status=PublicationStatus.Published.value,
        data_classification=DataClassification.Internal.value,
        sharing_policy=SharingPolicy.OrganizationWide.value,
        external_version="v3.1.0",
        created_at_utc=now - timedelta(days=150)
    )
    ag4 = AgentModel(
        id="ag-10000000-0000-0000-0000-000000000004",
        environment_id=env_sand.id,
        external_identifier="bot-legal-contract-004",
        display_name="Legal Contract Auditor",
        description="Experimental agent inspecting third-party vendor contracts against Contoso standard indemnification terms.",
        created_by_user_id=u4.id,
        publication_status=PublicationStatus.Draft.value,
        data_classification=DataClassification.Restricted.value,
        sharing_policy=SharingPolicy.SpecificUsersAndGroups.value,
        external_version="v0.9.0-draft",
        created_at_utc=now - timedelta(days=30)
    )
    ag5 = AgentModel(
        id="ag-10000000-0000-0000-0000-000000000005",
        environment_id=env_prod.id,
        external_identifier="bot-sec-soc-005",
        display_name="Enterprise Security & SOC Triage",
        description="Assists SecOps analysts with Microsoft Sentinel alert enrichment, Entra ID risky sign-in lookups, and phishing triage.",
        created_by_user_id=u1.id,
        publication_status=PublicationStatus.Published.value,
        data_classification=DataClassification.Restricted.value,
        sharing_policy=SharingPolicy.SpecificUsersAndGroups.value,
        external_version="v1.5.0",
        created_at_utc=now - timedelta(days=75)
    )
    ag6 = AgentModel(
        id="ag-10000000-0000-0000-0000-000000000006",
        environment_id=env_prod.id,
        external_identifier="bot-eng-devops-006",
        display_name="Engineering DevOps & Release Copilot",
        description="Provides real-time GitHub Actions build status, Azure DevOps sprint velocity, and PagerDuty on-call escalation lookups.",
        created_by_user_id=u2.id,
        publication_status=PublicationStatus.Published.value,
        data_classification=DataClassification.Internal.value,
        sharing_policy=SharingPolicy.DepartmentWide.value,
        external_version="v2.1.3",
        created_at_utc=now - timedelta(days=60)
    )
    ag7 = AgentModel(
        id="ag-10000000-0000-0000-0000-000000000007",
        environment_id=env_prod.id,
        external_identifier="bot-sales-cpq-007",
        display_name="Sales Deal Desk & CPQ Assistant",
        description="Streamlines Dynamics 365 quote approvals, enterprise discount threshold checks, and MSA status tracking.",
        created_by_user_id=u3.id,
        publication_status=PublicationStatus.Published.value,
        data_classification=DataClassification.Confidential.value,
        sharing_policy=SharingPolicy.DepartmentWide.value,
        external_version="v1.4.0",
        created_at_utc=now - timedelta(days=45)
    )
    ag8 = AgentModel(
        id="ag-10000000-0000-0000-0000-000000000008",
        environment_id=env_prod.id,
        external_identifier="bot-travel-expense-008",
        display_name="Travel & Expense Compliance Bot",
        description="Answers employee questions on SAP Concur expense policies, international per-diem limits, and receipt requirements.",
        created_by_user_id=u5.id,
        publication_status=PublicationStatus.Published.value,
        data_classification=DataClassification.Internal.value,
        sharing_policy=SharingPolicy.OrganizationWide.value,
        external_version="v1.2.1",
        created_at_utc=now - timedelta(days=50)
    )

    for a in [ag1, ag2, ag3, ag4, ag5, ag6, ag7, ag8]:
        db.add(a)

    db.flush()

    # Agent Owners
    db.add(AgentOwnerModel(id=str(uuid.uuid4()), agent_id=ag1.id, user_id=u2.id, ownership_type=OwnershipType.PrimaryCreator.value, created_at_utc=now))
    db.add(AgentOwnerModel(id=str(uuid.uuid4()), agent_id=ag2.id, user_id=u3.id, ownership_type=OwnershipType.PrimaryCreator.value, created_at_utc=now))
    db.add(AgentOwnerModel(id=str(uuid.uuid4()), agent_id=ag3.id, user_id=u5.id, ownership_type=OwnershipType.PrimaryCreator.value, created_at_utc=now))
    db.add(AgentOwnerModel(id=str(uuid.uuid4()), agent_id=ag4.id, user_id=u4.id, ownership_type=OwnershipType.PrimaryCreator.value, created_at_utc=now))
    db.add(AgentOwnerModel(id=str(uuid.uuid4()), agent_id=ag5.id, user_id=u1.id, ownership_type=OwnershipType.PrimaryCreator.value, created_at_utc=now))
    db.add(AgentOwnerModel(id=str(uuid.uuid4()), agent_id=ag6.id, user_id=u2.id, ownership_type=OwnershipType.PrimaryCreator.value, created_at_utc=now))
    db.add(AgentOwnerModel(id=str(uuid.uuid4()), agent_id=ag7.id, user_id=u3.id, ownership_type=OwnershipType.PrimaryCreator.value, created_at_utc=now))
    db.add(AgentOwnerModel(id=str(uuid.uuid4()), agent_id=ag8.id, user_id=u5.id, ownership_type=OwnershipType.PrimaryCreator.value, created_at_utc=now))

    # Agent Shares
    db.add(AgentShareModel(id=str(uuid.uuid4()), agent_id=ag1.id, shared_by_user_id=u2.id, principal_type=PrincipalType.OrganizationWide.value, principal_id="TENANT", principal_display_name="All Contoso Employees", permission_level=PermissionLevel.User.value, shared_at_utc=now - timedelta(days=100)))
    db.add(AgentShareModel(id=str(uuid.uuid4()), agent_id=ag2.id, shared_by_user_id=u3.id, principal_type=PrincipalType.Department.value, principal_id=dept_fin.id, principal_display_name="Finance & Procurement Department", permission_level=PermissionLevel.User.value, shared_at_utc=now - timedelta(days=80)))

    # Conversations & Transcripts
    c1 = ConversationModel(
        id="c1000000-0000-0000-0000-000000000001",
        agent_id=ag1.id,
        user_id=u6.id,
        external_identifier="conv-it-001928",
        correlation_id="corr-it-992182",
        channel="Teams",
        started_at_utc=now - timedelta(hours=3),
        ended_at_utc=now - timedelta(hours=2, minutes=55),
        duration_ms=300000,
        message_count=6,
        status=ConversationStatus.Completed.value,
        outcome=ConversationOutcome.Resolved.value,
        sentiment_score=0.92,
        user_satisfaction_rating=5,
        has_pii_detected=False
    )
    c2 = ConversationModel(
        id="c1000000-0000-0000-0000-000000000002",
        agent_id=ag2.id,
        user_id=u7.id,
        external_identifier="conv-fin-008271",
        correlation_id="corr-fin-110293",
        channel="DirectLine",
        started_at_utc=now - timedelta(hours=1),
        ended_at_utc=now - timedelta(minutes=45),
        duration_ms=900000,
        message_count=8,
        status=ConversationStatus.Completed.value,
        outcome=ConversationOutcome.Resolved.value,
        sentiment_score=0.78,
        user_satisfaction_rating=4,
        has_pii_detected=True
    )
    db.add(c1)
    db.add(c2)

    extra_convs = [
        (
            "c1000000-0000-0000-0000-000000000003", ag3.id, u6.id, "conv-hr-004112", "corr-hr-441029", "Teams",
            now - timedelta(hours=5), now - timedelta(hours=4, minutes=52), 480000, 4,
            ConversationStatus.Completed.value, ConversationOutcome.Resolved.value, 0.95, 5, False,
            [
                (SenderType.User.value, "What is our parental leave policy for full-time employees?", None, None, None),
                (SenderType.Agent.value, "Contoso provides 16 weeks of paid parental leave for all full-time employees regardless of tenure. You can submit your leave request in Workday under Time Off.", 410, "gpt-4o", '[{"toolName":"HR Workday Connector","executionTimeMs":310,"isSuccess":true,"requestPayloadSummary":"policy=parental_leave","responsePayloadSummary":"16 weeks paid"}]')
            ],
            '[{"speaker":"User","text":"What is our parental leave policy for full-time employees?"},{"speaker":"Agent","text":"Contoso provides 16 weeks of paid parental leave for all full-time employees regardless of tenure."}]',
            "Internal", False, 0
        ),
        (
            "c1000000-0000-0000-0000-000000000004", ag5.id, u1.id, "conv-sec-009184", "corr-sec-881204", "Teams",
            now - timedelta(hours=4), now - timedelta(hours=3, minutes=48), 720000, 6,
            ConversationStatus.Completed.value, ConversationOutcome.Resolved.value, 0.88, 5, False,
            [
                (SenderType.User.value, "Check Microsoft Sentinel for any impossible travel alerts on david.miller@contoso.com in the last 24 hours.", None, None, None),
                (SenderType.Agent.value, "I queried Microsoft Sentinel and Entra ID Risky Sign-ins. There are 0 impossible travel alerts for david.miller@contoso.com; last sign-in was from Redmond, WA (compliant device).", 680, "gpt-4o", '[{"toolName":"Microsoft Sentinel API","executionTimeMs":520,"isSuccess":true,"requestPayloadSummary":"upn=david.miller@contoso.com,window=24h","responsePayloadSummary":"0 alerts"}]')
            ],
            '[{"speaker":"User","text":"Check Microsoft Sentinel for any impossible travel alerts on david.miller@contoso.com in the last 24 hours."},{"speaker":"Agent","text":"0 impossible travel alerts found; last sign-in was from Redmond, WA."}]',
            "Restricted", False, 0
        ),
        (
            "c1000000-0000-0000-0000-000000000005", ag6.id, u2.id, "conv-eng-007721", "corr-eng-552910", "Teams",
            now - timedelta(hours=6), now - timedelta(hours=5, minutes=50), 600000, 4,
            ConversationStatus.ErrorTerminated.value, ConversationOutcome.Failed.value, 0.35, 2, False,
            [
                (SenderType.User.value, "Why did the main-api GitHub Actions deployment workflow fail on commit 8f3a21c?", None, None, None),
                (SenderType.Agent.value, "I encountered a gateway timeout while querying the GitHub Actions Workflow Run API. Please check the repository actions tab directly or retry in a few minutes.", 5040, "gpt-4o-mini", '[{"toolName":"GitHub Actions Connector","executionTimeMs":5000,"isSuccess":false,"httpStatus":504,"errorMessage":"HTTP 504 Gateway Timeout"}]')
            ],
            '[{"speaker":"User","text":"Why did the main-api GitHub Actions deployment workflow fail on commit 8f3a21c?"},{"speaker":"Agent","text":"Gateway timeout while querying GitHub Actions Workflow Run API."}]',
            "Internal", False, 0
        ),
        (
            "c1000000-0000-0000-0000-000000000006", ag7.id, u3.id, "conv-sal-003319", "corr-sal-339102", "DirectLine",
            now - timedelta(hours=8), now - timedelta(hours=7, minutes=45), 900000, 6,
            ConversationStatus.Completed.value, ConversationOutcome.Escalated.value, 0.62, 3, False,
            [
                (SenderType.User.value, "Can we approve a 28% enterprise discount on Dynamics 365 Quote Q-44910 for Fabrikam?", None, None, None),
                (SenderType.Agent.value, "A 28% discount exceeds the standard 20% automated Deal Desk threshold. I have escalated Quote Q-44910 to Finance VP approval in Dynamics 365.", 540, "gpt-4o", '[{"toolName":"Dynamics 365 CPQ Connector","executionTimeMs":430,"isSuccess":true,"requestPayloadSummary":"quote=Q-44910,discount=28%","responsePayloadSummary":"Escalated to VP"}]')
            ],
            '[{"speaker":"User","text":"Can we approve a 28% enterprise discount on Dynamics 365 Quote Q-44910 for Fabrikam?"},{"speaker":"Agent","text":"28% exceeds the 20% threshold; escalated to Finance VP approval."}]',
            "Confidential", False, 0
        ),
        (
            "c1000000-0000-0000-0000-000000000007", ag8.id, u6.id, "conv-trv-005510", "corr-trv-771234", "WebChat",
            now - timedelta(hours=10), now - timedelta(hours=9, minutes=56), 240000, 4,
            ConversationStatus.Completed.value, ConversationOutcome.Resolved.value, 0.91, 5, False,
            [
                (SenderType.User.value, "What is the daily meal per-diem limit for a business trip to London, UK?", None, None, None),
                (SenderType.Agent.value, "For London, UK, the Contoso SAP Concur meal per-diem limit is £75 GBP per day. Itemized receipts are required for any single expense over £25.", 320, "gpt-4o-mini", None)
            ],
            '[{"speaker":"User","text":"What is the daily meal per-diem limit for a business trip to London, UK?"},{"speaker":"Agent","text":"The Contoso SAP Concur meal per-diem limit for London is £75 GBP per day."}]',
            "Internal", False, 0
        ),
        (
            "c1000000-0000-0000-0000-000000000008", ag1.id, u5.id, "conv-it-001955", "corr-it-994512", "Teams",
            now - timedelta(hours=12), now - timedelta(hours=11, minutes=55), 300000, 4,
            ConversationStatus.Completed.value, ConversationOutcome.Resolved.value, 0.89, 4, False,
            [
                (SenderType.User.value, "I need Visio Plan 2 assigned to my account for an upcoming org chart review.", None, None, None),
                (SenderType.Agent.value, "I have submitted ServiceNow catalog request REQ0049182 for Visio Plan 2. Auto-approval is enabled for Department Leads; license provisioning will complete within 15 minutes.", 490, "gpt-4o", '[{"toolName":"ServiceNow Ticket API","executionTimeMs":390,"isSuccess":true,"requestPayloadSummary":"catalog=VisioPlan2","responsePayloadSummary":"REQ0049182 created"}]')
            ],
            '[{"speaker":"User","text":"I need Visio Plan 2 assigned to my account."},{"speaker":"Agent","text":"Submitted ServiceNow request REQ0049182 for Visio Plan 2."}]',
            "Internal", False, 0
        ),
        (
            "c1000000-0000-0000-0000-000000000009", ag2.id, u3.id, "conv-fin-008310", "corr-fin-118822", "Teams",
            now - timedelta(days=1, hours=2), now - timedelta(days=1, hours=1, minutes=52), 480000, 4,
            ConversationStatus.Completed.value, ConversationOutcome.Resolved.value, 0.84, 4, False,
            [
                (SenderType.User.value, "Has vendor Northwind Traders been cleared for Q4 ACH payments in SAP?", None, None, None),
                (SenderType.Agent.value, "Yes, Northwind Traders (Vendor ID V-10492) passed OFAC screening and has active ACH banking details verified in SAP S/4HANA.", 460, "gpt-4o", '[{"toolName":"SAP Customer Lookup Flow","executionTimeMs":380,"isSuccess":true,"requestPayloadSummary":"vendor=V-10492","responsePayloadSummary":"ACH Active"}]')
            ],
            '[{"speaker":"User","text":"Has vendor Northwind Traders been cleared for Q4 ACH payments in SAP?"},{"speaker":"Agent","text":"Yes, Vendor ID V-10492 is cleared for Q4 ACH payments."}]',
            "Confidential", False, 0
        ),
        (
            "c1000000-0000-0000-0000-000000000010", ag3.id, u7.id, "conv-hr-004199", "corr-hr-449901", "SharePoint",
            now - timedelta(days=1, hours=5), None, 180000, 2,
            ConversationStatus.Abandoned.value, ConversationOutcome.Abandoned.value, 0.50, None, False,
            [
                (SenderType.User.value, "How do I update my 401k beneficiary?", None, None, None),
                (SenderType.Agent.value, "You can update your 401(k) beneficiary directly in the Fidelity NetBenefits portal linked from Contoso HR Central. Would you like the direct SSO link?", 290, "gpt-4o-mini", None)
            ],
            '[{"speaker":"User","text":"How do I update my 401k beneficiary?"},{"speaker":"Agent","text":"You can update your 401(k) beneficiary in Fidelity NetBenefits."}]',
            "Internal", False, 0
        ),
        (
            "c1000000-0000-0000-0000-000000000011", ag6.id, u2.id, "conv-eng-007802", "corr-eng-559011", "Teams",
            now - timedelta(days=2, hours=3), now - timedelta(days=2, hours=2, minutes=54), 360000, 4,
            ConversationStatus.Completed.value, ConversationOutcome.Resolved.value, 0.93, 5, False,
            [
                (SenderType.User.value, "Who is primary on-call for the payments-gateway service tonight?", None, None, None),
                (SenderType.Agent.value, "According to PagerDuty, Alex Johnson is primary on-call for payments-gateway until 08:00 UTC, with Sarah Connor as secondary escalation.", 390, "gpt-4o-mini", '[{"toolName":"PagerDuty Schedule API","executionTimeMs":240,"isSuccess":true,"requestPayloadSummary":"service=payments-gateway","responsePayloadSummary":"Primary: Alex Johnson"}]')
            ],
            '[{"speaker":"User","text":"Who is primary on-call for the payments-gateway service tonight?"},{"speaker":"Agent","text":"Alex Johnson is primary on-call for payments-gateway until 08:00 UTC."}]',
            "Internal", False, 0
        ),
        (
            "c1000000-0000-0000-0000-000000000012", ag5.id, u4.id, "conv-sec-009210", "corr-sec-884500", "Teams",
            now - timedelta(days=2, hours=7), now - timedelta(days=2, hours=6, minutes=50), 600000, 4,
            ConversationStatus.Completed.value, ConversationOutcome.Resolved.value, 0.87, 5, True,
            [
                (SenderType.User.value, "Summarize the DLP incident for external email sent by contractor@partner.com.", None, None, None),
                (SenderType.Agent.value, "DLP Policy 'Block-SSN-External' triggered at 14:22 UTC. The message containing 140392811 was quarantined before egress.", 510, "gpt-4o", '[{"toolName":"Microsoft Purview DLP API","executionTimeMs":410,"isSuccess":true,"requestPayloadSummary":"actor=contractor@partner.com","responsePayloadSummary":"Quarantined"}]')
            ],
            '[{"speaker":"User","text":"Summarize the DLP incident for external email sent by contractor@partner.com."},{"speaker":"Agent","text":"DLP Policy Block-SSN-External triggered; message quarantined."}]',
            "Restricted", True, 1
        ),
    ]

    # Governance rule: every agent must have at least 3 conversations in the seed data.
    def _conv(n, agent, user, slug, chan, ago, q, a, tool, model, tool_ms=300, lat=420,
              status=None, outcome=None, sent=0.85, sat=4, cls="Internal", pii=False):
        status = status or ConversationStatus.Completed.value
        outcome = outcome or ConversationOutcome.Resolved.value
        cid = f"c1000000-0000-0000-0000-{n:012d}"
        tools = json.dumps([{"toolName": tool, "executionTimeMs": tool_ms, "isSuccess": status != ConversationStatus.ErrorTerminated.value,
                             "requestPayloadSummary": "query", "responsePayloadSummary": "ok"}])
        transcript = json.dumps([{"speaker": "User", "text": q}, {"speaker": "Agent", "text": a}])
        return (
            cid, agent.id, user.id, f"conv-{slug}-{n:06d}", f"corr-{slug}-{n:06d}", chan,
            now - ago, now - ago + timedelta(minutes=6), 360000, 2,
            status, outcome, sent, sat, pii,
            [(SenderType.User.value, q, None, None, None), (SenderType.Agent.value, a, lat, model, tools)],
            transcript, cls, pii, 1 if pii else 0,
        )

    extra_convs += [
        _conv(13, ag1, u7, "it", "Teams", timedelta(days=1, hours=2), "My laptop is not connecting to the corporate Wi-Fi after the update.", "Forget the Contoso-Corp network, rejoin it, and re-enroll the device certificate from the Self-Service Portal. I have opened ticket INC-48213 in case it persists.", "ServiceNow Ticket API", "gpt-4o", sat=5),
        _conv(14, ag2, u6, "fin", "Teams", timedelta(days=1, hours=5), "What is the approval limit for a PO without a second approver?", "Purchase orders up to 5,000 USD need a single approver; above that the Finance-Approvers group must co-approve.", "SAP Customer Lookup Flow", "gpt-4o-mini", tool_ms=5000, lat=5100,
              status=ConversationStatus.ErrorTerminated.value, outcome=ConversationOutcome.Failed.value, sent=0.35, sat=2),
        _conv(15, ag3, u5, "hr", "WebChat", timedelta(days=3, hours=1), "How do I enroll in the 401k matching program?", "Open Workday, go to Benefits, then Retirement Savings. Contoso matches 100% of contributions up to 4% of salary.", "HR Workday Connector", "gpt-4o", sat=5),
        _conv(16, ag4, u4, "leg", "Teams", timedelta(hours=9), "Flag unusual indemnification clauses in the Fabrikam master services agreement.", "Section 12.3 caps indemnification at 12 months of fees but excludes third-party IP claims. I recommend legal review before signature.", "Contract Repository API", "gpt-4o", tool_ms=620, lat=980, cls="Confidential", sent=0.9, sat=5),
        _conv(17, ag4, u3, "leg", "DirectLine", timedelta(days=2, hours=4), "Does our standard NDA cover affiliates of the counterparty?", "The standard mutual NDA (v4.2) covers named affiliates only. Add an affiliates schedule if the counterparty needs wider coverage.", "Contract Repository API", "gpt-4o-mini", tool_ms=410, lat=640, cls="Confidential"),
        _conv(18, ag4, u4, "leg", "Teams", timedelta(days=4, hours=2), "Summarize renewal dates for contracts expiring this quarter.", "Seven contracts expire this quarter. The earliest is the Northwind licensing agreement on the 14th, with a 60-day notice window already open.", "Contract Repository API", "gpt-4o", tool_ms=530, lat=870, cls="Confidential",
              status=ConversationStatus.Abandoned.value, outcome=ConversationOutcome.Abandoned.value, sent=0.5, sat=3),
        _conv(19, ag5, u1, "sec", "Teams", timedelta(days=1, hours=8), "List high-severity Sentinel incidents opened in the last 24 hours.", "Three high-severity incidents are open: a suspicious sign-in burst, an impossible-travel alert, and a mailbox rule change. All are assigned.", "Microsoft Sentinel API", "gpt-4o", tool_ms=480, lat=700, cls="Restricted", sent=0.88, sat=5),
        _conv(20, ag6, u2, "eng", "Teams", timedelta(days=1, hours=11), "Which services are blocked from the next release train?", "Two services are blocked: billing-api has a failing integration suite and notifications is waiting on a security review.", "GitHub Actions Connector", "gpt-4o-mini", tool_ms=350, lat=520, sat=4),
        _conv(21, ag7, u3, "sal", "DirectLine", timedelta(days=2, hours=6), "What discount band needs VP approval for an enterprise renewal?", "Discounts above 18% on enterprise renewals require VP Sales approval. Between 10% and 18% needs a regional director.", "Dynamics 365 CPQ Connector", "gpt-4o", tool_ms=430, lat=610, sat=4),
        _conv(22, ag7, u7, "sal", "Teams", timedelta(days=5, hours=3), "Generate a quote summary for the Contoso Retail expansion deal.", "Quote Q-20931 totals 214,500 USD over 36 months with 12% blended discount and standard payment terms.", "Dynamics 365 CPQ Connector", "gpt-4o", tool_ms=470, lat=790, sat=5),
        _conv(23, ag8, u7, "trv", "WebChat", timedelta(days=1, hours=4), "Is a hotel stay over 300 USD per night reimbursable?", "Nightly rates above 250 USD in tier-1 cities need pre-approval from your manager. Submit the approval with the expense report.", "Concur Expense API", "gpt-4o-mini", tool_ms=280, lat=450, sat=4),
        _conv(24, ag8, u6, "trv", "Teams", timedelta(days=3, hours=7), "Can I book a business-class flight for a 7-hour trip?", "Business class is permitted for single flights over 6 hours with director approval. I have started the approval request for you.", "Concur Expense API", "gpt-4o", tool_ms=320, lat=500, sat=5),
    ]

    for (cid, aid, uid, ext_id, corr_id, chan, started, ended, dur, msg_cnt, st, out, sent, sat, pii, msgs, tr_json, cls, tr_pii, tr_pii_cnt) in extra_convs:
        db.add(ConversationModel(
            id=cid, agent_id=aid, user_id=uid, external_identifier=ext_id, correlation_id=corr_id,
            channel=chan, started_at_utc=started, ended_at_utc=ended, duration_ms=dur,
            message_count=msg_cnt, status=st, outcome=out, sentiment_score=sent,
            user_satisfaction_rating=sat, has_pii_detected=pii
        ))
        db.flush()
        for idx, (sender, text, lat, model, tools_j) in enumerate(msgs):
            db.add(ChatMessageModel(
                id=str(uuid.uuid4()), conversation_id=cid, sender_type=sender,
                timestamp_utc=started + timedelta(minutes=idx), content_snippet=text,
                latency_ms=lat, model_name=model,
                prompt_tokens=280 if model else None,
                completion_tokens=95 if model else None,
                correlation_id=corr_id,
                tool_calls_json=tools_j
            ))
        db.add(TranscriptModel(
            id=str(uuid.uuid4()), conversation_id=cid, external_identifier=f"tr-{ext_id}",
            raw_transcript_json=tr_json, masked_transcript_json=tr_json,
            data_classification=cls, has_pii_detected=tr_pii, pii_entities_count=tr_pii_cnt
        ))

    # Chat Messages
    db.add(ChatMessageModel(id=str(uuid.uuid4()), conversation_id=c1.id, sender_type=SenderType.User.value, timestamp_utc=now - timedelta(hours=3), content_snippet="How do I reset my VPN password?"))
    db.add(ChatMessageModel(id=str(uuid.uuid4()), conversation_id=c1.id, sender_type=SenderType.Agent.value, timestamp_utc=now - timedelta(hours=3, minutes=-1), content_snippet="You can reset your VPN password at https://passwordreset.contoso.com or via Self-Service Portal."))

    db.add(ChatMessageModel(id=str(uuid.uuid4()), conversation_id=c2.id, sender_type=SenderType.User.value, timestamp_utc=now - timedelta(hours=1), content_snippet="Please check invoice for SSN [REDACTED_SSN] and CC [REDACTED_CREDIT_CARD]."))
    db.add(ChatMessageModel(id=str(uuid.uuid4()), conversation_id=c2.id, sender_type=SenderType.Agent.value, timestamp_utc=now - timedelta(minutes=59), content_snippet="I have located purchase order PO-9921."))

    # Transcripts
    t1 = TranscriptModel(
        id=str(uuid.uuid4()),
        conversation_id=c1.id,
        external_identifier="tr-conv-it-001928",
        raw_transcript_json='[{"speaker":"User","text":"How do I reset my VPN password?"},{"speaker":"Agent","text":"You can reset your VPN password at https://passwordreset.contoso.com"}]',
        masked_transcript_json='[{"speaker":"User","text":"How do I reset my VPN password?"},{"speaker":"Agent","text":"You can reset your VPN password at https://passwordreset.contoso.com"}]',
        data_classification="Internal",
        has_pii_detected=False
    )
    t2 = TranscriptModel(
        id=str(uuid.uuid4()),
        conversation_id=c2.id,
        external_identifier="tr-conv-fin-008271",
        raw_transcript_json='[{"speaker":"User","text":"Please check invoice for SSN 000-12-3456 and CC 4111-2222-3333-4444."},{"speaker":"Agent","text":"I have located purchase order PO-9921."}]',
        masked_transcript_json='[{"speaker":"User","text":"Please check invoice for SSN [REDACTED_SSN] and CC [REDACTED_CREDIT_CARD]."},{"speaker":"Agent","text":"I have located purchase order PO-9921."}]',
        data_classification="Confidential",
        has_pii_detected=True,
        pii_entities_count=2
    )
    db.add(t1)
    db.add(t2)

    # Telemetry & Errors
    telemetry_seed = [
        (ag1.id, u6.id, c1.id, now - timedelta(hours=3), "corr-it-992182", TelemetryEventType.AgentRequest.value, TelemetrySeverity.Information.value, 310.0, "Success", "CopilotStudioRuntime", "gpt-4o", 240, 85, 325, None, None, None, None),
        (ag2.id, u7.id, c2.id, now - timedelta(hours=1), "corr-fin-110293", TelemetryEventType.ToolInvoked.value, TelemetrySeverity.Error.value, 5020.0, "Failed", "PowerAutomateConnector", None, None, None, None, "SAP Customer Lookup Flow", "PowerAutomateFlow", "SAP_CONNECTOR_TIMEOUT", "SAP API endpoint failed to respond within 5000ms threshold."),
        (ag3.id, u6.id, "c1000000-0000-0000-0000-000000000003", now - timedelta(hours=5), "corr-hr-441029", TelemetryEventType.ModelInvoked.value, TelemetrySeverity.Information.value, 410.0, "Success", "AzureOpenAI", "gpt-4o", 310, 110, 420, None, None, None, None),
        (ag5.id, u1.id, "c1000000-0000-0000-0000-000000000004", now - timedelta(hours=4), "corr-sec-881204", TelemetryEventType.ToolInvoked.value, TelemetrySeverity.Information.value, 520.0, "Success", "AzureMonitor", None, None, None, None, "Microsoft Sentinel API", "CustomConnector", None, None),
        (ag6.id, u2.id, "c1000000-0000-0000-0000-000000000005", now - timedelta(hours=6), "corr-eng-552910", TelemetryEventType.Error.value, TelemetrySeverity.Error.value, 5000.0, "Failed", "GitHubActions", None, None, None, None, "GitHub Actions Connector", "OpenApiPlugin", "GATEWAY_TIMEOUT", "HTTP 504 Gateway Timeout while querying workflow run status."),
        (ag7.id, u3.id, "c1000000-0000-0000-0000-000000000006", now - timedelta(hours=8), "corr-sal-339102", TelemetryEventType.ToolInvoked.value, TelemetrySeverity.Warning.value, 430.0, "Success", "Dynamics365", None, None, None, None, "Dynamics 365 CPQ Connector", "CustomConnector", None, None),
        (ag8.id, u6.id, "c1000000-0000-0000-0000-000000000007", now - timedelta(hours=10), "corr-trv-771234", TelemetryEventType.ModelInvoked.value, TelemetrySeverity.Information.value, 320.0, "Success", "AzureOpenAI", "gpt-4o-mini", 190, 75, 265, None, None, None, None),
        (ag1.id, u5.id, "c1000000-0000-0000-0000-000000000008", now - timedelta(hours=12), "corr-it-994512", TelemetryEventType.ToolInvoked.value, TelemetrySeverity.Information.value, 390.0, "Success", "ServiceNow", None, None, None, None, "ServiceNow Ticket API", "OpenApiPlugin", None, None),
        (ag5.id, u4.id, "c1000000-0000-0000-0000-000000000012", now - timedelta(days=2, hours=7), "corr-sec-884500", TelemetryEventType.SecurityEvent.value, TelemetrySeverity.Warning.value, 410.0, "Success", "MicrosoftPurview", None, None, None, None, "Microsoft Purview DLP API", "CustomConnector", None, None),
    ]
    for (aid, uid, cid, ts, corr, etype, sev, dur, st, src, mname, pt, ct, tt, tname, ttype, ecode, emsg) in telemetry_seed:
        db.add(TelemetryEventModel(
            id=str(uuid.uuid4()), agent_id=aid, user_id=uid, conversation_id=cid, timestamp_utc=ts,
            correlation_id=corr, event_type=etype, severity=sev, duration_ms=dur, status=st, source=src,
            model_name=mname, prompt_tokens=pt, completion_tokens=ct, total_tokens=tt,
            tool_name=tname, tool_type=ttype, error_code=ecode, error_message=emsg
        ))

    db.add(ErrorEventModel(id=str(uuid.uuid4()), agent_id=ag2.id, conversation_id=c2.id, external_identifier="err-99120", trace_id="trace-fin-001", error_code="SAP_CONNECTOR_TIMEOUT", message="SAP API endpoint failed to respond within 5000ms threshold.", component="PowerAutomateConnector", is_resolved=False))
    db.add(ErrorEventModel(id=str(uuid.uuid4()), agent_id=ag6.id, conversation_id="c1000000-0000-0000-0000-000000000005", external_identifier="err-99121", trace_id="trace-eng-002", error_code="GATEWAY_TIMEOUT", message="HTTP 504 Gateway Timeout while querying GitHub Actions Workflow Run API.", component="GitHubActionsConnector", is_resolved=False))

    # Audit Events
    db.add(AuditEventModel(id=str(uuid.uuid4()), timestamp_utc=now - timedelta(hours=2), actor_user_id=u2.id, actor_principal_name="alex.johnson@contoso.com", actor_type="User", actor_ip_address="10.0.4.12", action="AGENT_SHARED", resource="Agent", resource_id=ag1.id, target="All Contoso Employees", source="Application", correlation_id="corr-audit-001", severity="Information", agent_id=ag1.id, agent_name=ag1.display_name, metadata_json='{"PermissionLevel":"User"}'))
    db.add(AuditEventModel(id=str(uuid.uuid4()), timestamp_utc=now - timedelta(hours=1), actor_user_id=u4.id, actor_principal_name="elena.rostova@contoso.com", actor_type="User", actor_ip_address="10.0.5.88", action="TRANSCRIPT_VIEWED", resource="Transcript", resource_id=c2.id, target="conv-fin-008271", source="Application", correlation_id="corr-audit-002", severity="Warning", agent_id=ag2.id, agent_name=ag2.display_name, metadata_json='{"PiiUnmasked":true}'))

    # Integration Sources & Jobs
    s_entra = IntegrationSourceModel(id="is-001", provider_type=ProviderType.MicrosoftEntraId.value, display_name="Microsoft Entra ID User & Group Sync", is_enabled=True, last_successful_sync_utc=now - timedelta(hours=1), last_sync_status=SyncStatusType.Healthy.value)
    s_copilot = IntegrationSourceModel(id="is-002", provider_type=ProviderType.CopilotStudioDataverse.value, display_name="Copilot Studio Dataverse Catalog Sync", is_enabled=True, last_successful_sync_utc=now - timedelta(minutes=30), last_sync_status=SyncStatusType.Healthy.value)
    s_insights = IntegrationSourceModel(id="is-003", provider_type=ProviderType.AzureAppInsights.value, display_name="Azure Application Insights Telemetry", is_enabled=True, last_successful_sync_utc=now - timedelta(minutes=5), last_sync_status=SyncStatusType.Healthy.value)

    db.add(s_entra)
    db.add(s_copilot)
    db.add(s_insights)

    # Deterministic sync history (drives provider latency, record counts and success rate).
    for src, spec in [
        (s_entra, [(180, 41, 40, 120, 6), (120, 38, 37, 118, 4), (60, 36, 36, 118, 2)]),
        (s_copilot, [(90, 22, 24, 60, 3), (60, 18, 19, 58, 2), (30, 14, 15, 58, 1)]),
        (s_insights, [(20, 9, 9, 4000, 120), (10, 8, 8, 3900, 90), (5, 7, 7, 3900, 80)]),
    ]:
        for minutes_ago, secs, _unused, processed, updated in spec:
            started = now - timedelta(minutes=minutes_ago)
            db.add(SyncJobModel(
                id=str(uuid.uuid4()), integration_source_id=src.id, job_type="IncrementalSync",
                started_at_utc=started, completed_at_utc=started + timedelta(seconds=secs),
                status=JobStatusType.Completed.value, items_processed=processed,
                items_created=max(0, processed // 20), items_updated=updated,
                items_unchanged=max(0, processed - processed // 20 - updated),
            ))

    db.commit()
