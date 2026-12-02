from typing import List, Optional, Set, Tuple
from datetime import datetime, timezone
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import select, func, or_, and_

from app.persistence.models import (
    AgentModel, AgentOwnerModel, AgentVersionModel, AgentShareModel,
    UserModel, DepartmentModel, EntraGroupModel, ConversationModel,
    ChatMessageModel, TranscriptModel, ErrorEventModel, TelemetryEventModel,
    AuditEventModel, IntegrationSourceModel, SyncJobModel, RoleModel,
    PermissionModel, RolePermissionModel, UserRoleModel, GroupRoleModel,
    AgentEnvironmentModel
)
from app.domain.enums import (
    PublicationStatus, PrincipalType, PermissionLevel, OwnershipType
)
from app.application.dtos import (
    AgentFilterParams, PaginationParams, PagedResult, ConversationFilterParams,
    TelemetryFilterParams, AuditFilterParams
)

class RbacRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_user_effective_permissions(self, user_id: str) -> Set[str]:
        # Query user roles -> permissions
        query = (
            select(PermissionModel.code)
            .join(RolePermissionModel, PermissionModel.id == RolePermissionModel.permission_id)
            .join(RoleModel, RolePermissionModel.role_id == RoleModel.id)
            .join(UserRoleModel, RoleModel.id == UserRoleModel.role_id)
            .where(UserRoleModel.user_id == user_id)
        )
        results = self.db.execute(query).scalars().all()
        return set(results)

    def get_active_shares_for_agent(self, agent_id: str) -> List[AgentShareModel]:
        now = datetime.now(timezone.utc)
        stmt = (
            select(AgentShareModel)
            .where(
                AgentShareModel.agent_id == agent_id,
                AgentShareModel.revoked_at_utc.is_(None),
                or_(
                    AgentShareModel.expires_at_utc.is_(None),
                    AgentShareModel.expires_at_utc > now
                )
            )
        )
        return list(self.db.execute(stmt).scalars().all())

class AgentRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, agent_id: str) -> Optional[AgentModel]:
        return self.db.query(AgentModel).filter(AgentModel.id == agent_id, AgentModel.is_deleted == False).first()

    def get_with_details(self, agent_id: str) -> Optional[AgentModel]:
        return (
            self.db.query(AgentModel)
            .options(
                joinedload(AgentModel.created_by_user).joinedload(UserModel.department),
                joinedload(AgentModel.environment),
                joinedload(AgentModel.owners).joinedload(AgentOwnerModel.user),
                joinedload(AgentModel.versions),
                joinedload(AgentModel.shares)
            )
            .filter(AgentModel.id == agent_id, AgentModel.is_deleted == False)
            .first()
        )

    def get_filtered_agents(self, filters: AgentFilterParams, pagination: PaginationParams) -> Tuple[List[AgentModel], int]:
        query = (
            self.db.query(AgentModel)
            .options(
                joinedload(AgentModel.created_by_user).joinedload(UserModel.department),
                joinedload(AgentModel.environment),
                joinedload(AgentModel.owners).joinedload(AgentOwnerModel.user)
            )
            .filter(AgentModel.is_deleted == False)
        )

        if filters.search_term:
            term = f"%{filters.search_term}%"
            query = query.filter(or_(AgentModel.display_name.ilike(term), AgentModel.description.ilike(term), AgentModel.external_identifier.ilike(term)))
        if filters.status:
            query = query.filter(AgentModel.publication_status == filters.status)
        if filters.classification:
            query = query.filter(AgentModel.data_classification == filters.classification)
        if filters.department_id:
            query = query.join(UserModel, AgentModel.created_by_user_id == UserModel.id).filter(UserModel.department_id == filters.department_id)
        if filters.environment_id:
            query = query.filter(AgentModel.environment_id == filters.environment_id)
        if filters.owner_user_id:
            query = query.join(AgentOwnerModel, AgentModel.id == AgentOwnerModel.agent_id).filter(AgentOwnerModel.user_id == filters.owner_user_id)

        total_count = query.count()
        offset = (pagination.page_number - 1) * pagination.page_size
        items = query.order_by(AgentModel.display_name).offset(offset).limit(pagination.page_size).all()
        return items, total_count

class UserRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, user_id: str) -> Optional[UserModel]:
        return (
            self.db.query(UserModel)
            .options(
                joinedload(UserModel.department),
                joinedload(UserModel.user_roles).joinedload(UserRoleModel.role)
            )
            .filter(UserModel.id == user_id, UserModel.is_deleted == False)
            .first()
        )

    def get_by_email(self, email: str) -> Optional[UserModel]:
        return (
            self.db.query(UserModel)
            .options(
                joinedload(UserModel.department),
                joinedload(UserModel.user_roles).joinedload(UserRoleModel.role)
            )
            .filter(UserModel.email.ilike(email), UserModel.is_deleted == False)
            .first()
        )

    def get_filtered_users(self, search_term: Optional[str], department_id: Optional[str], pagination: PaginationParams) -> Tuple[List[UserModel], int]:
        query = (
            self.db.query(UserModel)
            .options(
                joinedload(UserModel.department),
                joinedload(UserModel.user_roles).joinedload(UserRoleModel.role)
            )
            .filter(UserModel.is_deleted == False)
        )
        if search_term:
            term = f"%{search_term}%"
            query = query.filter(or_(UserModel.display_name.ilike(term), UserModel.email.ilike(term), UserModel.user_principal_name.ilike(term)))
        if department_id:
            query = query.filter(UserModel.department_id == department_id)

        total_count = query.count()
        offset = (pagination.page_number - 1) * pagination.page_size
        items = query.order_by(UserModel.display_name).offset(offset).limit(pagination.page_size).all()
        return items, total_count

    def get_groups(self, search_term: Optional[str], pagination: PaginationParams) -> Tuple[List[EntraGroupModel], int]:
        query = self.db.query(EntraGroupModel).filter(EntraGroupModel.is_deleted == False)
        if search_term:
            term = f"%{search_term}%"
            query = query.filter(EntraGroupModel.display_name.ilike(term))
        total_count = query.count()
        offset = (pagination.page_number - 1) * pagination.page_size
        items = query.order_by(EntraGroupModel.display_name).offset(offset).limit(pagination.page_size).all()
        return items, total_count

class ConversationRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_filtered_conversations(self, filters: ConversationFilterParams, pagination: PaginationParams) -> Tuple[List[ConversationModel], int]:
        query = (
            self.db.query(ConversationModel)
            .options(
                joinedload(ConversationModel.agent),
                joinedload(ConversationModel.user),
                joinedload(ConversationModel.messages)
            )
        )
        if filters.agent_id:
            query = query.filter(ConversationModel.agent_id == filters.agent_id)
        if filters.user_id:
            query = query.filter(ConversationModel.user_id == filters.user_id)
        if filters.status:
            query = query.filter(ConversationModel.status == filters.status)
        if filters.outcome:
            query = query.filter(ConversationModel.outcome == filters.outcome)
        if filters.has_pii_only:
            query = query.filter(ConversationModel.has_pii_detected == True)

        total_count = query.count()
        offset = (pagination.page_number - 1) * pagination.page_size
        items = query.order_by(ConversationModel.started_at_utc.desc()).offset(offset).limit(pagination.page_size).all()
        return items, total_count

    def get_by_id(self, conversation_id: str) -> Optional[ConversationModel]:
        return (
            self.db.query(ConversationModel)
            .options(
                joinedload(ConversationModel.agent),
                joinedload(ConversationModel.user),
                joinedload(ConversationModel.messages),
                joinedload(ConversationModel.transcript)
            )
            .filter(ConversationModel.id == conversation_id)
            .first()
        )

    def get_with_transcript(self, conversation_id: str) -> Optional[ConversationModel]:
        return (
            self.db.query(ConversationModel)
            .options(
                joinedload(ConversationModel.agent),
                joinedload(ConversationModel.user),
                joinedload(ConversationModel.transcript)
            )
            .filter(ConversationModel.id == conversation_id)
            .first()
        )

class AuditRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_filtered_logs(self, filters: AuditFilterParams, pagination: PaginationParams) -> Tuple[List[AuditEventModel], int]:
        query = self.db.query(AuditEventModel).options(joinedload(AuditEventModel.actor_user))
        if filters.actor_user_id:
            query = query.filter(AuditEventModel.actor_user_id == filters.actor_user_id)
        if filters.action:
            query = query.filter(AuditEventModel.action == filters.action)
        if filters.resource:
            query = query.filter(AuditEventModel.resource == filters.resource)
        if filters.agent_id:
            query = query.filter(AuditEventModel.agent_id == filters.agent_id)
        if filters.severity:
            query = query.filter(AuditEventModel.severity == filters.severity)

        total_count = query.count()
        offset = (pagination.page_number - 1) * pagination.page_size
        items = query.order_by(AuditEventModel.timestamp_utc.desc()).offset(offset).limit(pagination.page_size).all()
        return items, total_count

    def add_audit_event(self, event: AuditEventModel):
        self.db.add(event)
        self.db.commit()

class TelemetryRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_filtered_events(self, filters: TelemetryFilterParams, pagination: PaginationParams) -> Tuple[List[TelemetryEventModel], int]:
        query = self.db.query(TelemetryEventModel).options(joinedload(TelemetryEventModel.agent), joinedload(TelemetryEventModel.user))
        if filters.agent_id:
            query = query.filter(TelemetryEventModel.agent_id == filters.agent_id)
        if filters.user_id:
            query = query.filter(TelemetryEventModel.user_id == filters.user_id)
        if filters.conversation_id:
            query = query.filter(TelemetryEventModel.conversation_id == filters.conversation_id)
        if filters.event_type:
            query = query.filter(TelemetryEventModel.event_type == filters.event_type)
        if filters.severity:
            query = query.filter(TelemetryEventModel.severity == filters.severity)
        if filters.correlation_id:
            query = query.filter(TelemetryEventModel.correlation_id == filters.correlation_id)

        total_count = query.count()
        offset = (pagination.page_number - 1) * pagination.page_size
        items = query.order_by(TelemetryEventModel.timestamp_utc.desc()).offset(offset).limit(pagination.page_size).all()
        return items, total_count

    def get_filtered_errors(self, agent_id: Optional[str], pagination: PaginationParams) -> Tuple[List[ErrorEventModel], int]:
        query = self.db.query(ErrorEventModel).options(joinedload(ErrorEventModel.agent))
        if agent_id:
            query = query.filter(ErrorEventModel.agent_id == agent_id)
        total_count = query.count()
        offset = (pagination.page_number - 1) * pagination.page_size
        items = query.order_by(ErrorEventModel.created_at_utc.desc()).offset(offset).limit(pagination.page_size).all()
        return items, total_count
