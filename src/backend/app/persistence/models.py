import uuid
from datetime import datetime, timezone
from typing import List, Optional
from sqlalchemy import (
    Column, String, Integer, Float, Boolean, DateTime, ForeignKey, Text, Enum as SQLEnum, Table
)
from sqlalchemy.orm import declarative_base, relationship

Base = declarative_base()

def utc_now():
    return datetime.now(timezone.utc)

class OrganizationModel(Base):
    __tablename__ = "organizations"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    external_tenant_id = Column(String(255), default="", nullable=False)
    display_name = Column(String(255), default="", nullable=False)
    primary_domain = Column(String(255), default="", nullable=False)

    departments = relationship("DepartmentModel", back_populates="organization", cascade="all, delete-orphan")
    users = relationship("UserModel", back_populates="organization", cascade="all, delete-orphan")
    groups = relationship("EntraGroupModel", back_populates="organization", cascade="all, delete-orphan")

class DepartmentModel(Base):
    __tablename__ = "departments"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    organization_id = Column(String(36), ForeignKey("organizations.id"), nullable=False)
    external_dept_id = Column(String(255), nullable=True)
    code = Column(String(50), default="", nullable=False)
    name = Column(String(255), default="", nullable=False)
    department_head_user_id = Column(String(36), nullable=True)

    organization = relationship("OrganizationModel", back_populates="departments")
    users = relationship("UserModel", back_populates="department")

class UserModel(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    organization_id = Column(String(36), ForeignKey("organizations.id"), nullable=False)
    department_id = Column(String(36), ForeignKey("departments.id"), nullable=True)

    external_identifier = Column(String(255), default="", nullable=False)
    source_system = Column(String(100), default="MicrosoftEntra", nullable=False)
    user_principal_name = Column(String(255), default="", nullable=False, index=True)
    display_name = Column(String(255), default="", nullable=False)
    email = Column(String(255), default="", nullable=False)
    job_title = Column(String(255), nullable=True)
    account_enabled = Column(Boolean, default=True, nullable=False)

    source_timestamp_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    ingested_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    last_synced_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    change_hash = Column(String(255), nullable=True)

    is_deleted = Column(Boolean, default=False, nullable=False)
    deleted_at_utc = Column(DateTime(timezone=True), nullable=True)
    deleted_by = Column(String(255), nullable=True)

    organization = relationship("OrganizationModel", back_populates="users")
    department = relationship("DepartmentModel", back_populates="users")
    user_roles = relationship("UserRoleModel", back_populates="user", cascade="all, delete-orphan")
    owned_agents = relationship("AgentOwnerModel", back_populates="user", cascade="all, delete-orphan")

class EntraGroupModel(Base):
    __tablename__ = "entra_groups"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    organization_id = Column(String(36), ForeignKey("organizations.id"), nullable=False)
    external_identifier = Column(String(255), default="", nullable=False)
    source_system = Column(String(100), default="MicrosoftEntra", nullable=False)
    display_name = Column(String(255), default="", nullable=False)
    mail_nickname = Column(String(255), nullable=True)
    group_type = Column(String(50), default="Security", nullable=False)
    member_count = Column(Integer, default=0, nullable=False)

    source_timestamp_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    ingested_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    last_synced_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    change_hash = Column(String(255), nullable=True)

    is_deleted = Column(Boolean, default=False, nullable=False)
    deleted_at_utc = Column(DateTime(timezone=True), nullable=True)
    deleted_by = Column(String(255), nullable=True)

    organization = relationship("OrganizationModel", back_populates="groups")

class AgentEnvironmentModel(Base):
    __tablename__ = "agent_environments"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    external_environment_id = Column(String(255), default="", nullable=False)
    display_name = Column(String(255), default="", nullable=False)
    environment_type = Column(String(50), default="Production", nullable=False)
    region = Column(String(100), default="", nullable=False)
    is_governed = Column(Boolean, default=True, nullable=False)
    last_synced_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    agents = relationship("AgentModel", back_populates="environment")

class AgentModel(Base):
    __tablename__ = "agents"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    environment_id = Column(String(36), ForeignKey("agent_environments.id"), nullable=False)
    external_identifier = Column(String(255), default="", nullable=False)
    source_system = Column(String(100), default="CopilotStudio", nullable=False)
    display_name = Column(String(255), default="", nullable=False)
    description = Column(Text, default="", nullable=False)

    created_by_user_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    publication_status = Column(String(50), default="Draft", nullable=False)
    data_classification = Column(String(50), default="Internal", nullable=False)
    sharing_policy = Column(String(50), default="SpecificUsersAndGroups", nullable=False)

    external_version = Column(String(50), nullable=True)
    change_hash = Column(String(255), nullable=True)

    source_timestamp_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    ingested_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    last_synced_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    last_modified_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    is_deleted = Column(Boolean, default=False, nullable=False)
    deleted_at_utc = Column(DateTime(timezone=True), nullable=True)
    deleted_by = Column(String(255), nullable=True)

    environment = relationship("AgentEnvironmentModel", back_populates="agents")
    created_by_user = relationship("UserModel", foreign_keys=[created_by_user_id])
    owners = relationship("AgentOwnerModel", back_populates="agent", cascade="all, delete-orphan")
    versions = relationship("AgentVersionModel", back_populates="agent", cascade="all, delete-orphan")
    shares = relationship("AgentShareModel", back_populates="agent", cascade="all, delete-orphan")

class AgentOwnerModel(Base):
    __tablename__ = "agent_owners"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    agent_id = Column(String(36), ForeignKey("agents.id"), nullable=False)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    ownership_type = Column(String(50), default="PrimaryCreator", nullable=False)

    agent = relationship("AgentModel", back_populates="owners")
    user = relationship("UserModel", back_populates="owned_agents")

class AgentVersionModel(Base):
    __tablename__ = "agent_versions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    agent_id = Column(String(36), ForeignKey("agents.id"), nullable=False)
    external_version_id = Column(String(255), nullable=True)
    version_number = Column(String(50), default="", nullable=False)
    status = Column(String(50), default="Active", nullable=False)

    created_by_user_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    published_by_user_id = Column(String(36), ForeignKey("users.id"), nullable=True)
    published_at_utc = Column(DateTime(timezone=True), nullable=True)
    changelog = Column(Text, nullable=True)
    configuration_snapshot_json = Column(Text, nullable=True)

    agent = relationship("AgentModel", back_populates="versions")
    created_by_user = relationship("UserModel", foreign_keys=[created_by_user_id])
    published_by_user = relationship("UserModel", foreign_keys=[published_by_user_id])

class AgentShareModel(Base):
    __tablename__ = "agent_shares"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    agent_id = Column(String(36), ForeignKey("agents.id"), nullable=False)
    shared_by_user_id = Column(String(36), ForeignKey("users.id"), nullable=False)

    principal_type = Column(String(50), nullable=False)
    principal_id = Column(String(255), default="", nullable=False)
    principal_display_name = Column(String(255), default="", nullable=False)
    permission_level = Column(String(50), default="User", nullable=False)

    shared_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    expires_at_utc = Column(DateTime(timezone=True), nullable=True)
    revoked_at_utc = Column(DateTime(timezone=True), nullable=True)
    revoked_by_user_id = Column(String(36), nullable=True)
    revocation_reason = Column(Text, nullable=True)

    agent = relationship("AgentModel", back_populates="shares")
    shared_by_user = relationship("UserModel", foreign_keys=[shared_by_user_id])

class AgentAccessModel(Base):
    __tablename__ = "agent_access_evaluations"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    agent_id = Column(String(36), ForeignKey("agents.id"), nullable=False)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    effective_permission = Column(String(50), nullable=False)
    granted_via = Column(String(50), nullable=False)
    source_share_id = Column(String(36), nullable=True)
    evaluated_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)

class ConversationModel(Base):
    __tablename__ = "conversations"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    agent_id = Column(String(36), ForeignKey("agents.id"), nullable=False)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=True)

    external_identifier = Column(String(255), default="", nullable=False)
    source_system = Column(String(100), default="CopilotStudio", nullable=False)
    correlation_id = Column(String(255), default="", nullable=False)
    channel = Column(String(100), default="Teams", nullable=False)

    started_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    ended_at_utc = Column(DateTime(timezone=True), nullable=True)
    duration_ms = Column(Integer, default=0, nullable=False)
    message_count = Column(Integer, default=0, nullable=False)
    status = Column(String(50), default="Completed", nullable=False)
    outcome = Column(String(50), default="Resolved", nullable=False)
    sentiment_score = Column(Float, nullable=True)
    user_satisfaction_rating = Column(Integer, nullable=True)
    has_pii_detected = Column(Boolean, default=False, nullable=False)

    source_timestamp_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    ingested_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    last_synced_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    change_hash = Column(String(255), nullable=True)

    agent = relationship("AgentModel")
    user = relationship("UserModel")
    messages = relationship("ChatMessageModel", back_populates="conversation", cascade="all, delete-orphan")
    transcript = relationship("TranscriptModel", back_populates="conversation", uselist=False, cascade="all, delete-orphan")

class ChatMessageModel(Base):
    __tablename__ = "chat_messages"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    conversation_id = Column(String(36), ForeignKey("conversations.id"), nullable=False)
    external_message_id = Column(String(255), nullable=True)
    sender_type = Column(String(50), nullable=False)
    timestamp_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    content_snippet = Column(Text, default="", nullable=False)
    token_count_estimate = Column(Integer, nullable=True)
    latency_ms = Column(Integer, nullable=True)

    model_name = Column(String(255), nullable=True)
    prompt_tokens = Column(Integer, nullable=True)
    completion_tokens = Column(Integer, nullable=True)
    tool_calls_json = Column(Text, nullable=True)
    knowledge_sources_json = Column(Text, nullable=True)
    correlation_id = Column(String(255), nullable=True)
    telemetry_event_ids_json = Column(Text, nullable=True)

    conversation = relationship("ConversationModel", back_populates="messages")

class TranscriptModel(Base):
    __tablename__ = "transcripts"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    conversation_id = Column(String(36), ForeignKey("conversations.id"), nullable=False, unique=True)
    external_identifier = Column(String(255), default="", nullable=False)
    source_system = Column(String(100), default="MicrosoftDataverse", nullable=False)

    raw_transcript_json = Column(Text, default="", nullable=False)
    masked_transcript_json = Column(Text, default="", nullable=False)
    redacted_transcript_json = Column(Text, nullable=True)

    data_classification = Column(String(50), default="Internal", nullable=False)
    retention_expires_at_utc = Column(DateTime(timezone=True), nullable=True)
    is_redacted = Column(Boolean, default=False, nullable=False)
    redaction_policy_applied = Column(String(255), nullable=True)
    requires_access_logging = Column(Boolean, default=True, nullable=False)
    last_audited_access_utc = Column(DateTime(timezone=True), nullable=True)
    last_audited_by_principal = Column(String(255), nullable=True)

    has_pii_detected = Column(Boolean, default=False, nullable=False)
    pii_entities_count = Column(Integer, default=0, nullable=False)
    detected_topics_json = Column(Text, nullable=True)
    language = Column(String(50), default="en-US", nullable=False)

    source_timestamp_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    ingested_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    last_synced_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    change_hash = Column(String(255), nullable=True)

    conversation = relationship("ConversationModel", back_populates="transcript")

class ToolInvocationModel(Base):
    __tablename__ = "tool_invocations"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    conversation_id = Column(String(36), ForeignKey("conversations.id"), nullable=False)
    agent_id = Column(String(36), ForeignKey("agents.id"), nullable=False)

    trace_id = Column(String(255), nullable=True)
    tool_name = Column(String(255), default="", nullable=False)
    tool_type = Column(String(50), nullable=False)
    started_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    execution_time_ms = Column(Integer, default=0, nullable=False)
    is_success = Column(Boolean, default=True, nullable=False)
    http_status = Column(Integer, nullable=True)
    error_message = Column(Text, nullable=True)
    request_payload_summary = Column(Text, nullable=True)
    response_payload_summary = Column(Text, nullable=True)

class ErrorEventModel(Base):
    __tablename__ = "error_events"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    agent_id = Column(String(36), ForeignKey("agents.id"), nullable=False)
    conversation_id = Column(String(36), ForeignKey("conversations.id"), nullable=True)

    external_identifier = Column(String(255), default="", nullable=False)
    source_system = Column(String(100), default="AzureApplicationInsights", nullable=False)

    trace_id = Column(String(255), nullable=True)
    error_code = Column(String(100), default="", nullable=False)
    message = Column(Text, default="", nullable=False)
    component = Column(String(255), default="", nullable=False)
    stack_trace = Column(Text, nullable=True)
    is_resolved = Column(Boolean, default=False, nullable=False)

    source_timestamp_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    ingested_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    last_synced_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    change_hash = Column(String(255), nullable=True)

    agent = relationship("AgentModel")

class MetricSnapshotModel(Base):
    __tablename__ = "metric_snapshots"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    agent_id = Column(String(36), ForeignKey("agents.id"), nullable=True)
    timestamp_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    time_granularity = Column(String(50), default="Hourly", nullable=False)
    active_users = Column(Integer, default=0, nullable=False)
    total_conversations = Column(Integer, default=0, nullable=False)
    average_latency_ms = Column(Float, default=0.0, nullable=False)
    p95_latency_ms = Column(Float, default=0.0, nullable=False)
    error_rate_percentage = Column(Float, default=0.0, nullable=False)
    total_tokens_used = Column(Integer, default=0, nullable=False)

class TelemetryEventModel(Base):
    __tablename__ = "telemetry_events"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    agent_id = Column(String(36), ForeignKey("agents.id"), nullable=True)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=True)
    conversation_id = Column(String(36), ForeignKey("conversations.id"), nullable=True)

    timestamp_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    correlation_id = Column(String(255), default="", nullable=False)
    event_type = Column(String(50), nullable=False)
    severity = Column(String(50), default="Information", nullable=False)

    duration_ms = Column(Float, nullable=True)
    status = Column(String(50), default="Success", nullable=False)
    source = Column(String(100), default="CopilotStudioRuntime", nullable=False)

    model_name = Column(String(255), nullable=True)
    prompt_tokens = Column(Integer, nullable=True)
    completion_tokens = Column(Integer, nullable=True)
    total_tokens = Column(Integer, nullable=True)

    tool_name = Column(String(255), nullable=True)
    tool_type = Column(String(100), nullable=True)
    knowledge_source_name = Column(String(255), nullable=True)

    dependency_target = Column(String(255), nullable=True)
    dependency_type = Column(String(100), nullable=True)
    http_status_code = Column(Integer, nullable=True)

    error_code = Column(String(100), nullable=True)
    error_message = Column(Text, nullable=True)
    stack_trace = Column(Text, nullable=True)

    client_ip_address = Column(String(100), nullable=True)
    channel = Column(String(100), nullable=True)
    metadata_json = Column(Text, nullable=True)

    external_identifier = Column(String(255), default="", nullable=False)
    source_system = Column(String(100), default="CopilotStudio", nullable=False)
    source_timestamp_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    ingested_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    last_synced_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    change_hash = Column(String(255), nullable=True)

    agent = relationship("AgentModel")
    user = relationship("UserModel")

class AuditEventModel(Base):
    __tablename__ = "audit_events"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    timestamp_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    actor_user_id = Column(String(36), ForeignKey("users.id"), nullable=True)

    actor_principal_name = Column(String(255), default="", nullable=False)
    actor_type = Column(String(50), default="User", nullable=False)
    actor_ip_address = Column(String(100), default="127.0.0.1", nullable=False)
    action = Column(String(100), default="", nullable=False)
    resource = Column(String(100), default="", nullable=False)
    resource_id = Column(String(255), default="", nullable=False)
    external_resource_id = Column(String(255), nullable=True)
    target = Column(String(255), default="", nullable=False)
    source = Column(String(100), default="Application", nullable=False)
    correlation_id = Column(String(255), default="", nullable=False)
    severity = Column(String(50), default="Information", nullable=False)
    agent_id = Column(String(36), nullable=True)
    agent_name = Column(String(255), nullable=True)
    metadata_json = Column(Text, default="{}", nullable=False)

    actor_user = relationship("UserModel", foreign_keys=[actor_user_id])

class IntegrationSourceModel(Base):
    __tablename__ = "integration_sources"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    provider_type = Column(String(100), nullable=False)
    display_name = Column(String(255), default="", nullable=False)
    is_enabled = Column(Boolean, default=True, nullable=False)
    endpoint_configuration_json = Column(Text, default="{}", nullable=False)
    last_successful_sync_utc = Column(DateTime(timezone=True), nullable=True)
    last_sync_status = Column(String(50), default="NeverRun", nullable=False)

    sync_jobs = relationship("SyncJobModel", back_populates="integration_source", cascade="all, delete-orphan")

class SyncJobModel(Base):
    __tablename__ = "sync_jobs"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    integration_source_id = Column(String(36), ForeignKey("integration_sources.id"), nullable=False)
    job_type = Column(String(100), default="", nullable=False)
    watermark_timestamp_utc = Column(DateTime(timezone=True), nullable=True)
    started_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    completed_at_utc = Column(DateTime(timezone=True), nullable=True)
    status = Column(String(50), default="Running", nullable=False)

    items_processed = Column(Integer, default=0, nullable=False)
    items_created = Column(Integer, default=0, nullable=False)
    items_updated = Column(Integer, default=0, nullable=False)
    items_unchanged = Column(Integer, default=0, nullable=False)
    error_message = Column(Text, nullable=True)

    integration_source = relationship("IntegrationSourceModel", back_populates="sync_jobs")

class RoleModel(Base):
    __tablename__ = "roles"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    name = Column(String(100), default="", nullable=False, unique=True)
    description = Column(Text, default="", nullable=False)
    is_system_role = Column(Boolean, default=False, nullable=False)

    role_permissions = relationship("RolePermissionModel", back_populates="role", cascade="all, delete-orphan")
    user_roles = relationship("UserRoleModel", back_populates="role", cascade="all, delete-orphan")
    group_roles = relationship("GroupRoleModel", back_populates="role", cascade="all, delete-orphan")

class PermissionModel(Base):
    __tablename__ = "permissions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    code = Column(String(100), default="", nullable=False, unique=True)
    module = Column(String(100), default="", nullable=False)
    description = Column(Text, default="", nullable=False)

    role_permissions = relationship("RolePermissionModel", back_populates="permission", cascade="all, delete-orphan")

class RolePermissionModel(Base):
    __tablename__ = "role_permissions"

    role_id = Column(String(36), ForeignKey("roles.id"), primary_key=True)
    permission_id = Column(String(36), ForeignKey("permissions.id"), primary_key=True)
    assigned_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    role = relationship("RoleModel", back_populates="role_permissions")
    permission = relationship("PermissionModel", back_populates="role_permissions")

class UserRoleModel(Base):
    __tablename__ = "user_roles"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    user_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    role_id = Column(String(36), ForeignKey("roles.id"), nullable=False)
    assigned_by = Column(String(255), default="", nullable=False)

    user = relationship("UserModel", back_populates="user_roles")
    role = relationship("RoleModel", back_populates="user_roles")

class GroupRoleModel(Base):
    __tablename__ = "group_roles"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at_utc = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    modified_at_utc = Column(DateTime(timezone=True), nullable=True)

    group_id = Column(String(36), ForeignKey("entra_groups.id"), nullable=False)
    role_id = Column(String(36), ForeignKey("roles.id"), nullable=False)
    assigned_by = Column(String(255), default="", nullable=False)

    group = relationship("EntraGroupModel")
    role = relationship("RoleModel", back_populates="group_roles")
