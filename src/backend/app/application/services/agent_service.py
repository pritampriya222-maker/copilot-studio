import uuid
from datetime import datetime, timezone
from typing import List, Optional
from sqlalchemy.orm import Session

from app.persistence.models import AgentModel, AgentShareModel, AgentOwnerModel, AuditEventModel, ConversationModel, ChatMessageModel
from app.application.metrics import failure_rate_pct, mean
from app.persistence.repositories import AgentRepository, UserRepository, RbacRepository, AuditRepository
from app.application.services.authorization_service import AuthorizationService
from app.application.dtos import (
    AgentFilterParams, PaginationParams, PagedResult, AgentSummaryDto,
    AgentDetailDto, AgentOwnerDto, AgentVersionDto, AgentShareDto,
    ShareAgentRequest, TransferOwnershipRequest
)
from app.domain.enums import OwnershipType, PublicationStatus

class AgentService:
    def __init__(self, db: Session):
        self.db = db
        self.agent_repo = AgentRepository(db)
        self.user_repo = UserRepository(db)
        self.rbac_repo = RbacRepository(db)
        self.audit_repo = AuditRepository(db)
        self.auth_service = AuthorizationService(db)

    def _map_summary(self, agent: AgentModel) -> AgentSummaryDto:
        primary_owner = next((o for o in agent.owners if o.ownership_type == OwnershipType.PrimaryCreator.value), None)
        if not primary_owner and agent.owners:
            primary_owner = agent.owners[0]

        creator = agent.created_by_user
        dept = creator.department if creator and creator.department else (primary_owner.user.department if primary_owner and primary_owner.user and primary_owner.user.department else None)

        # Usage, failure rate and latency come from the conversation store.
        convs = self.db.query(ConversationModel).filter(ConversationModel.agent_id == agent.id).all()
        conv_count = len(convs)
        user_count = len({c.user_id for c in convs if c.user_id})
        message_count = sum(c.message_count for c in convs)
        error_rate = failure_rate_pct(convs)
        latencies = [
            m.latency_ms
            for m in self.db.query(ChatMessageModel)
            .filter(ChatMessageModel.conversation_id.in_([c.id for c in convs]), ChatMessageModel.sender_type == "Agent")
            .all()
            if m.latency_ms is not None
        ] if convs else []
        if agent.publication_status == PublicationStatus.Archived.value or not convs:
            health = "Healthy"
        else:
            health = "Healthy" if error_rate <= 2.0 else ("Degraded" if error_rate <= 5.0 else "Critical")

        return AgentSummaryDto(
            id=agent.id,
            external_identifier=agent.external_identifier,
            display_name=agent.display_name,
            description=agent.description,
            publication_status=agent.publication_status,
            data_classification=agent.data_classification,
            sharing_policy=agent.sharing_policy,
            external_version=agent.external_version or "v1.0.0",
            creator_id=agent.created_by_user_id,
            creator_name=creator.display_name if creator else "System Creator",
            creator_email=creator.email if creator else "",
            primary_owner_id=primary_owner.user_id if primary_owner else agent.created_by_user_id,
            primary_owner_name=primary_owner.user.display_name if primary_owner and primary_owner.user else (creator.display_name if creator else ""),
            primary_owner_email=primary_owner.user.email if primary_owner and primary_owner.user else (creator.email if creator else ""),
            department_id=dept.id if dept else None,
            department_name=dept.name if dept else "",
            department_code=dept.code if dept else "",
            environment_id=agent.environment_id,
            environment_name=agent.environment.display_name if agent.environment else "Default",
            environment_type=agent.environment.environment_type if agent.environment else "Production",
            created_at_utc=agent.created_at_utc,
            last_modified_at_utc=agent.last_modified_at_utc,
            last_synced_at_utc=agent.last_synced_at_utc,
            last_activity_at_utc=agent.last_modified_at_utc,
            active_users_count=user_count,
            total_conversations_count=conv_count,
            total_messages_count=message_count,
            health_status=health,
            error_rate_percentage=error_rate,
            average_latency_ms=mean(latencies)
        )

    def get_agents_paged(self, filters: AgentFilterParams, pagination: PaginationParams, actor_user_id: Optional[str] = None) -> PagedResult:
        items, total_count = self.agent_repo.get_filtered_agents(filters, pagination)

        # Filter items based on user visibility if actor_user_id provided
        if actor_user_id:
            filtered_items = []
            for agent in items:
                if self.auth_service.can_user_view_agent(actor_user_id, agent.id):
                    filtered_items.append(agent)
            items = filtered_items
            total_count = len(items)

        summaries = [self._map_summary(a) for a in items]
        return PagedResult.create(summaries, total_count, pagination.page_number, pagination.page_size)

    def get_agent_by_id(self, agent_id: str) -> Optional[AgentDetailDto]:
        agent = self.agent_repo.get_with_details(agent_id)
        if not agent:
            return None

        summary = self._map_summary(agent)

        owners_dto = [
            AgentOwnerDto(
                id=o.id,
                agent_id=o.agent_id,
                user_id=o.user_id,
                display_name=o.user.display_name if o.user else "",
                email=o.user.email if o.user else "",
                ownership_type=o.ownership_type,
                is_primary=(o.ownership_type == OwnershipType.PrimaryCreator.value),
                assigned_at_utc=o.created_at_utc
            )
            for o in agent.owners
        ]

        versions_dto = [
            AgentVersionDto(
                id=v.id,
                agent_id=v.agent_id,
                external_version_id=v.external_version_id,
                version_number=v.version_number,
                status=v.status,
                created_by_user_id=v.created_by_user_id,
                created_by_name=v.created_by_user.display_name if v.created_by_user else "",
                created_by_email=v.created_by_user.email if v.created_by_user else "",
                created_at_utc=v.created_at_utc,
                published_by_user_id=v.published_by_user_id,
                published_by_name=v.published_by_user.display_name if v.published_by_user else None,
                published_at_utc=v.published_at_utc,
                changelog=v.changelog,
                configuration_snapshot_json=v.configuration_snapshot_json
            )
            for v in agent.versions
        ]

        shares_dto = [
            AgentShareDto(
                id=s.id,
                agent_id=s.agent_id,
                shared_by_user_id=s.shared_by_user_id,
                shared_by_name=s.shared_by_user.display_name if s.shared_by_user else "",
                principal_type=s.principal_type,
                principal_id=s.principal_id,
                principal_display_name=s.principal_display_name,
                permission_level=s.permission_level,
                shared_at_utc=s.shared_at_utc,
                expires_at_utc=s.expires_at_utc,
                is_active=(s.revoked_at_utc is None),
                revoked_at_utc=s.revoked_at_utc,
                revocation_reason=s.revocation_reason
            )
            for s in agent.shares
        ]

        return AgentDetailDto(
            **summary.model_dump(),
            source_system=agent.source_system,
            change_hash=agent.change_hash or "",
            region=agent.environment.region if agent.environment else "us-east",
            source_timestamp_utc=agent.source_timestamp_utc,
            ingested_at_utc=agent.ingested_at_utc,
            total_sessions_count=summary.total_conversations_count,
            success_rate_percentage=98.5,
            owners=owners_dto,
            versions=versions_dto,
            shares=shares_dto
        )

    def share_agent(self, agent_id: str, request: ShareAgentRequest, actor_user_id: str) -> AgentShareDto:
        agent = self.agent_repo.get_by_id(agent_id)
        if not agent:
            raise ValueError(f"Agent with ID '{agent_id}' not found.")

        actor_user = self.user_repo.get_by_id(actor_user_id)

        share = AgentShareModel(
            id=str(uuid.uuid4()),
            agent_id=agent_id,
            shared_by_user_id=actor_user_id,
            principal_type=request.principal_type,
            principal_id=request.principal_id,
            principal_display_name=request.principal_display_name,
            permission_level=request.permission_level,
            shared_at_utc=datetime.now(timezone.utc),
            expires_at_utc=request.expires_at_utc
        )
        self.db.add(share)

        # Record Audit Event
        audit = AuditEventModel(
            id=str(uuid.uuid4()),
            timestamp_utc=datetime.now(timezone.utc),
            actor_user_id=actor_user_id,
            actor_principal_name=actor_user.user_principal_name if actor_user else "",
            actor_type="User",
            actor_ip_address="127.0.0.1",
            action="AGENT_SHARED",
            resource="Agent",
            resource_id=agent_id,
            target=request.principal_display_name,
            source="Application",
            correlation_id=str(uuid.uuid4()),
            severity="Information",
            agent_id=agent_id,
            agent_name=agent.display_name,
            metadata_json=f'{{"PermissionLevel":"{request.permission_level}","PrincipalType":"{request.principal_type}"}}'
        )
        self.db.add(audit)
        self.db.commit()
        self.db.refresh(share)

        return AgentShareDto(
            id=share.id,
            agent_id=share.agent_id,
            shared_by_user_id=share.shared_by_user_id,
            shared_by_name=actor_user.display_name if actor_user else "",
            principal_type=share.principal_type,
            principal_id=share.principal_id,
            principal_display_name=share.principal_display_name,
            permission_level=share.permission_level,
            shared_at_utc=share.shared_at_utc,
            expires_at_utc=share.expires_at_utc,
            is_active=True
        )

    def revoke_agent_share(self, agent_id: str, share_id: str, actor_user_id: str, reason: Optional[str] = None):
        share = self.db.query(AgentShareModel).filter(AgentShareModel.id == share_id, AgentShareModel.agent_id == agent_id).first()
        if not share:
            raise ValueError(f"Agent share with ID '{share_id}' not found.")

        share.revoked_at_utc = datetime.now(timezone.utc)
        share.revoked_by_user_id = actor_user_id
        share.revocation_reason = reason or "Administrative revocation"

        actor_user = self.user_repo.get_by_id(actor_user_id)
        agent = self.agent_repo.get_by_id(agent_id)

        audit = AuditEventModel(
            id=str(uuid.uuid4()),
            timestamp_utc=datetime.now(timezone.utc),
            actor_user_id=actor_user_id,
            actor_principal_name=actor_user.user_principal_name if actor_user else "",
            actor_type="User",
            actor_ip_address="127.0.0.1",
            action="AGENT_ACCESS_REVOKED",
            resource="Agent",
            resource_id=agent_id,
            target=share.principal_display_name,
            source="Application",
            correlation_id=str(uuid.uuid4()),
            severity="Warning",
            agent_id=agent_id,
            agent_name=agent.display_name if agent else "",
            metadata_json=f'{{"Reason":"{reason or "Revoked"}"}}'
        )
        self.db.add(audit)
        self.db.commit()

    def transfer_ownership(self, agent_id: str, request: TransferOwnershipRequest, actor_user_id: str) -> AgentDetailDto:
        agent = self.agent_repo.get_with_details(agent_id)
        if not agent:
            raise ValueError(f"Agent '{agent_id}' not found.")

        new_owner = self.user_repo.get_by_id(request.new_owner_user_id)
        if not new_owner:
            raise ValueError(f"Target owner user '{request.new_owner_user_id}' not found.")

        # Update primary owner
        primary_owner = next((o for o in agent.owners if o.ownership_type == OwnershipType.PrimaryCreator.value), None)
        if primary_owner:
            primary_owner.ownership_type = OwnershipType.CoOwner.value

        new_owner_record = AgentOwnerModel(
            id=str(uuid.uuid4()),
            agent_id=agent_id,
            user_id=request.new_owner_user_id,
            ownership_type=OwnershipType.PrimaryCreator.value
        )
        self.db.add(new_owner_record)

        actor_user = self.user_repo.get_by_id(actor_user_id)
        audit = AuditEventModel(
            id=str(uuid.uuid4()),
            timestamp_utc=datetime.now(timezone.utc),
            actor_user_id=actor_user_id,
            actor_principal_name=actor_user.user_principal_name if actor_user else "",
            actor_type="User",
            actor_ip_address="127.0.0.1",
            action="AGENT_OWNER_CHANGED",
            resource="Agent",
            resource_id=agent_id,
            target=new_owner.display_name,
            source="Application",
            correlation_id=str(uuid.uuid4()),
            severity="Information",
            agent_id=agent_id,
            agent_name=agent.display_name,
            metadata_json=f'{{"Justification":"{request.justification or "Transfer"}"}}'
        )
        self.db.add(audit)
        self.db.commit()

        return self.get_agent_by_id(agent_id)
