from datetime import datetime
from typing import List, Optional, Any, Set, Dict
from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from app.domain.enums import (
    PublicationStatus, DataClassification, SharingPolicy, EnvironmentType,
    OwnershipType, AgentVersionStatus, PrincipalType, PermissionLevel, GrantedVia,
    ConversationStatus, ConversationOutcome, SenderType, ToolType,
    TelemetryEventType, TelemetrySeverity, ProviderType, SyncStatusType, JobStatusType
)

class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True
    )

# Pagination Models
class PaginationParams(CamelModel):
    page_number: int = 1
    page_size: int = 20

class PagedResult(CamelModel):
    items: List[Any]
    page_number: int
    page_size: int
    total_count: int
    total_pages: int
    has_previous_page: bool
    has_next_page: bool

    @classmethod
    def create(cls, items: List[Any], total_count: int, page_number: int, page_size: int):
        total_pages = (total_count + page_size - 1) // page_size if page_size > 0 else 1
        return cls(
            items=items,
            page_number=page_number,
            page_size=page_size,
            total_count=total_count,
            total_pages=total_pages,
            has_previous_page=page_number > 1,
            has_next_page=page_number < total_pages
        )

# Agent DTOs
class AgentFilterParams(CamelModel):
    search_term: Optional[str] = None
    status: Optional[PublicationStatus] = None
    classification: Optional[DataClassification] = None
    department_id: Optional[str] = None
    environment_id: Optional[str] = None
    owner_user_id: Optional[str] = None
    environment_type: Optional[EnvironmentType] = None
    is_governed_only: Optional[bool] = None

class AgentSummaryDto(CamelModel):
    id: str
    external_identifier: str = ""
    display_name: str = ""
    description: str = ""
    publication_status: PublicationStatus = PublicationStatus.Draft
    data_classification: DataClassification = DataClassification.Internal
    sharing_policy: SharingPolicy = SharingPolicy.SpecificUsersAndGroups
    external_version: str = ""

    creator_id: str
    creator_name: str = ""
    creator_email: str = ""

    primary_owner_id: str
    primary_owner_name: str = ""
    primary_owner_email: str = ""

    department_id: Optional[str] = None
    department_name: str = ""
    department_code: str = ""

    environment_id: str
    environment_name: str = ""
    environment_type: EnvironmentType = EnvironmentType.Production

    created_at_utc: datetime
    last_modified_at_utc: datetime
    last_synced_at_utc: datetime
    last_activity_at_utc: Optional[datetime] = None

    active_users_count: int = 0
    total_conversations_count: int = 0
    total_messages_count: int = 0
    health_status: str = "Healthy"
    error_rate_percentage: float = 0.0
    average_latency_ms: float = 0.0

class AgentOwnerDto(CamelModel):
    id: str
    agent_id: str
    user_id: str
    display_name: str = ""
    email: str = ""
    ownership_type: OwnershipType = OwnershipType.PrimaryCreator
    is_primary: bool = False
    assigned_at_utc: datetime

class AgentVersionDto(CamelModel):
    id: str
    agent_id: str
    external_version_id: Optional[str] = None
    version_number: str = ""
    status: AgentVersionStatus = AgentVersionStatus.Active
    created_by_user_id: str
    created_by_name: str = ""
    created_by_email: str = ""
    created_at_utc: datetime
    published_by_user_id: Optional[str] = None
    published_by_name: Optional[str] = None
    published_at_utc: Optional[datetime] = None
    changelog: Optional[str] = None
    configuration_snapshot_json: Optional[str] = None

class AgentShareDto(CamelModel):
    id: str
    agent_id: str
    shared_by_user_id: str
    shared_by_name: str = ""
    principal_type: PrincipalType
    principal_id: str
    principal_display_name: str
    permission_level: PermissionLevel
    shared_at_utc: datetime
    expires_at_utc: Optional[datetime] = None
    is_active: bool = True
    revoked_at_utc: Optional[datetime] = None
    revocation_reason: Optional[str] = None

class ShareAgentRequest(CamelModel):
    principal_type: PrincipalType
    principal_id: str
    principal_display_name: str
    permission_level: PermissionLevel = PermissionLevel.User
    expires_at_utc: Optional[datetime] = None

class TransferOwnershipRequest(CamelModel):
    new_owner_user_id: str
    justification: Optional[str] = None

class AgentDetailDto(AgentSummaryDto):
    source_system: str = "CopilotStudio"
    change_hash: str = ""
    region: str = ""
    source_timestamp_utc: datetime
    ingested_at_utc: datetime
    total_sessions_count: int = 0
    success_rate_percentage: float = 98.5
    owners: List[AgentOwnerDto] = []
    versions: List[AgentVersionDto] = []
    shares: List[AgentShareDto] = []

class AgentUsageDto(CamelModel):
    agent_id: str
    agent_name: str
    total_sessions: int = 0
    total_messages: int = 0
    total_tokens: int = 0
    active_users: int = 0
    average_latency_ms: float = 0.0
    error_rate_percentage: float = 0.0
    monthly_estimated_cost_usd: float = 0.0

# User & Identity DTOs
class UserDto(CamelModel):
    id: str
    external_identifier: str
    user_principal_name: str
    display_name: str
    email: str
    job_title: Optional[str] = None
    department_id: Optional[str] = None
    department_name: str = ""
    account_enabled: bool = True
    roles: List[str] = []
    last_synced_at_utc: datetime

class GroupDto(CamelModel):
    id: str
    external_identifier: str
    display_name: str
    mail_nickname: Optional[str] = None
    group_type: str = "Security"
    member_count: int = 0
    last_synced_at_utc: datetime

# Conversation DTOs
class ConversationFilterParams(CamelModel):
    agent_id: Optional[str] = None
    user_id: Optional[str] = None
    status: Optional[ConversationStatus] = None
    outcome: Optional[ConversationOutcome] = None
    channel: Optional[str] = None
    has_pii_only: Optional[bool] = None
    search_term: Optional[str] = None

class ChatMessageDto(CamelModel):
    id: str
    conversation_id: str
    sender_type: SenderType
    timestamp_utc: datetime
    content_snippet: str
    token_count_estimate: Optional[int] = None
    latency_ms: Optional[int] = None
    model_name: Optional[str] = None
    prompt_tokens: Optional[int] = None
    completion_tokens: Optional[int] = None
    total_tokens: Optional[int] = None
    correlation_id: Optional[str] = None
    tool_calls: Optional[List[Dict[str, Any]]] = None
    knowledge_sources: Optional[List[Dict[str, Any]]] = None
    telemetry_event_ids: Optional[List[str]] = None

class TranscriptDto(CamelModel):
    id: str
    conversation_id: str
    agent_id: str
    agent_name: str = ""
    user_name: str = ""
    external_identifier: str
    raw_transcript_json: str
    masked_transcript_json: str
    data_classification: str = "Internal"
    is_redacted: bool = False
    has_pii_detected: bool = False
    pii_entities_count: int = 0
    language: str = "en-US"
    last_audited_access_utc: Optional[datetime] = None

class ConversationDto(CamelModel):
    id: str
    agent_id: str
    agent_name: str = ""
    user_id: Optional[str] = None
    user_name: str = ""
    user_email: str = ""
    external_identifier: str
    correlation_id: str
    channel: str
    started_at_utc: datetime
    ended_at_utc: Optional[datetime] = None
    duration_ms: int
    message_count: int
    status: ConversationStatus
    outcome: ConversationOutcome
    sentiment_score: Optional[float] = None
    user_satisfaction_rating: Optional[int] = None
    has_pii_detected: bool = False
    messages: List[ChatMessageDto] = []
    is_transcript_access_allowed: bool = True
    is_audit_logged: bool = True
    transcript: Optional[TranscriptDto] = None

# Telemetry DTOs
class TelemetryFilterParams(CamelModel):
    agent_id: Optional[str] = None
    user_id: Optional[str] = None
    conversation_id: Optional[str] = None
    event_type: Optional[TelemetryEventType] = None
    severity: Optional[TelemetrySeverity] = None
    correlation_id: Optional[str] = None

class TelemetryEventDto(CamelModel):
    id: str
    agent_id: Optional[str] = None
    agent_name: str = ""
    user_id: Optional[str] = None
    user_name: str = ""
    conversation_id: Optional[str] = None
    timestamp_utc: datetime
    correlation_id: str
    event_type: TelemetryEventType
    severity: TelemetrySeverity
    duration_ms: Optional[float] = None
    status: str
    source: str
    model_name: Optional[str] = None
    prompt_tokens: Optional[int] = None
    completion_tokens: Optional[int] = None
    total_tokens: Optional[int] = None
    tool_name: Optional[str] = None
    tool_type: Optional[str] = None
    error_code: Optional[str] = None
    error_message: Optional[str] = None

class ErrorEventDto(CamelModel):
    id: str
    agent_id: str
    agent_name: str = ""
    conversation_id: Optional[str] = None
    external_identifier: str
    trace_id: Optional[str] = None
    error_code: str
    message: str
    component: str
    stack_trace: Optional[str] = None
    is_resolved: bool
    timestamp_utc: datetime

# Audit DTOs
class AuditFilterParams(CamelModel):
    actor_user_id: Optional[str] = None
    action: Optional[str] = None
    resource: Optional[str] = None
    agent_id: Optional[str] = None
    severity: Optional[str] = None

class AuditEventDto(CamelModel):
    id: str
    timestamp_utc: datetime
    actor_user_id: Optional[str] = None
    actor_principal_name: str
    actor_display_name: str = ""
    actor_type: str
    actor_ip_address: str
    action: str
    resource: str
    resource_id: str
    target: str
    source: str
    correlation_id: str
    severity: str
    agent_id: Optional[str] = None
    agent_name: Optional[str] = None
    metadata_json: str

# Analytics DTOs
class TimeSeriesDataPointDto(CamelModel):
    timestamp_utc: str
    label: str
    sessions_count: int = 0
    messages_count: int = 0
    active_users_count: int = 0
    error_count: int = 0
    average_latency_ms: float = 0.0

class DepartmentUsageDto(CamelModel):
    department: str
    sessions_count: int = 0
    messages_count: int = 0
    unique_users_count: int = 0
    share_percentage: float = 0.0

class AgentPerformanceSummaryDto(CamelModel):
    agent_id: str
    agent_name: str
    department: str
    environment: str = "Production"
    sessions_count: int = 0
    unique_users_count: int = 0
    messages_count: int = 0
    success_rate_percentage: float = 100.0
    failure_rate_percentage: float = 0.0
    average_latency_ms: float = 0.0
    p95_latency_ms: float = 0.0
    returning_users_count: int = 0
    last_activity_utc: str = ""

class AgentAnalyticsDto(CamelModel):
    total_sessions: int = 0
    total_unique_users: int = 0
    total_messages: int = 0
    overall_success_rate_percentage: float = 100.0
    overall_failure_rate_percentage: float = 0.0
    average_latency_ms: float = 0.0
    p95_latency_ms: float = 0.0
    returning_users_count: int = 0
    returning_users_percentage: float = 0.0
    activity_over_time: List[TimeSeriesDataPointDto] = []
    usage_by_department: List[DepartmentUsageDto] = []
    usage_by_agent: List[AgentPerformanceSummaryDto] = []

class UserAdoptionSummaryDto(CamelModel):
    user_id: str
    user_principal_name: str
    display_name: str
    department: str
    agents_used_count: int = 0
    sessions_count: int = 0
    messages_count: int = 0
    last_activity_utc: str = ""

class UserAnalyticsDto(CamelModel):
    total_active_users: int = 0
    average_sessions_per_user: float = 0.0
    average_messages_per_user: float = 0.0
    single_agent_users_count: int = 0
    multi_agent_users_count: int = 0
    top_users: List[UserAdoptionSummaryDto] = []
    department_adoption: List[DepartmentUsageDto] = []

class ModelPerformanceSummaryDto(CamelModel):
    model_name: str
    requests_count: int = 0
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0
    average_latency_ms: float = 0.0
    error_count: int = 0
    error_rate_percentage: float = 0.0
    estimated_cost_usd: float = 0.0
    token_share_percentage: float = 0.0

class ModelAnalyticsDto(CamelModel):
    total_model_requests: int = 0
    total_tokens_consumed: int = 0
    total_prompt_tokens: int = 0
    total_completion_tokens: int = 0
    total_estimated_cost_usd: float = 0.0
    average_model_latency_ms: float = 0.0
    overall_model_error_rate_percentage: float = 0.0
    models: List[ModelPerformanceSummaryDto] = []

class ToolPerformanceSummaryDto(CamelModel):
    tool_name: str
    tool_type: str
    invocation_count: int = 0
    success_count: int = 0
    failure_count: int = 0
    success_rate_percentage: float = 100.0
    average_execution_time_ms: float = 0.0
    p95_execution_time_ms: float = 0.0
    agent_distribution: List[str] = []
    most_common_error: str = "None"

class ToolAnalyticsDto(CamelModel):
    total_invocations: int = 0
    overall_success_rate_percentage: float = 100.0
    average_execution_time_ms: float = 0.0
    tools: List[ToolPerformanceSummaryDto] = []

class ErrorByTypeDto(CamelModel):
    error_code: str
    error_message_summary: str
    count: int = 0
    percentage_of_total: float = 0.0
    most_common_severity: str = "Warning"

class ErrorByAgentDto(CamelModel):
    agent_id: str
    agent_name: str
    error_count: int = 0
    failure_rate_percentage: float = 0.0
    top_error_code: str = ""

class ErrorSeverityBreakdownDto(CamelModel):
    severity: str
    count: int = 0
    percentage: float = 0.0

class ErrorAnalyticsDto(CamelModel):
    total_errors: int = 0
    error_rate_percentage: float = 0.0
    errors_by_type: List[ErrorByTypeDto] = []
    errors_by_agent: List[ErrorByAgentDto] = []
    errors_over_time: List[TimeSeriesDataPointDto] = []
    severity_breakdown: List[ErrorSeverityBreakdownDto] = []

class AnalyticsOverviewDto(CamelModel):
    # Backward-compatible fields
    total_token_spend_usd: float = 1420.50
    total_tokens_consumed: int = 7102500
    active_agents_count: int = 0
    total_conversations_count: int = 0
    average_satisfaction_rating: float = 4.7
    active_users_count: int = 0

    # Enterprise Frontend-compatible fields
    time_range_applied: str = "30d"
    effective_start_date_utc: str = ""
    effective_end_date_utc: str = ""
    aggregated_at_utc: str = ""
    freshness_lag_seconds: int = 120
    data_freshness_notice: str = "Real-time sync within 120s SLA"
    total_sessions: int = 0
    active_users: int = 0
    total_messages: int = 0
    success_rate_percentage: float = 98.4
    average_latency_ms: float = 420.0
    p95_latency_ms: float = 980.0
    total_tokens_used: int = 7102500
    estimated_spend_usd: float = 1420.50

    agent_analytics: Optional[AgentAnalyticsDto] = None
    user_analytics: Optional[UserAnalyticsDto] = None
    model_analytics: Optional[ModelAnalyticsDto] = None
    tool_analytics: Optional[ToolAnalyticsDto] = None
    error_analytics: Optional[ErrorAnalyticsDto] = None

# RBAC DTOs
class PermissionDto(CamelModel):
    id: str
    code: str
    module: str
    description: str

class RoleDto(CamelModel):
    id: str
    name: str
    description: str
    is_system_role: bool
    permissions: List[PermissionDto] = []

class UpdateRolePermissionsRequest(CamelModel):
    permission_codes: List[str]

# Integration DTOs
class IntegrationSourceDto(CamelModel):
    id: str
    provider_type: ProviderType
    display_name: str
    is_enabled: bool
    last_successful_sync_utc: Optional[datetime] = None
    last_sync_status: SyncStatusType

class SyncJobDto(CamelModel):
    id: str
    integration_source_id: str
    job_type: str
    started_at_utc: datetime
    completed_at_utc: Optional[datetime] = None
    status: JobStatusType
    items_processed: int = 0
    items_created: int = 0
    items_updated: int = 0
    error_message: Optional[str] = None
