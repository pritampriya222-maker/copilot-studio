from typing import Optional, Dict, Any
from sqlalchemy.orm import Session

from app.persistence.models import AuditEventModel
from app.persistence.repositories import AuditRepository
from app.application.dtos import AuditFilterParams, PaginationParams, PagedResult, AuditEventDto

class AuditService:
    def __init__(self, db: Session):
        self.db = db
        self.audit_repo = AuditRepository(db)

    def _map_audit(self, ev: AuditEventModel) -> AuditEventDto:
        return AuditEventDto(
            id=ev.id,
            timestamp_utc=ev.timestamp_utc,
            actor_user_id=ev.actor_user_id,
            actor_principal_name=ev.actor_principal_name,
            actor_display_name=ev.actor_user.display_name if ev.actor_user else ev.actor_principal_name,
            actor_type=ev.actor_type,
            actor_ip_address=ev.actor_ip_address,
            action=ev.action,
            resource=ev.resource,
            resource_id=ev.resource_id,
            target=ev.target,
            source=ev.source,
            correlation_id=ev.correlation_id,
            severity=ev.severity,
            agent_id=ev.agent_id,
            agent_name=ev.agent_name,
            metadata_json=ev.metadata_json
        )

    def get_logs_paged(self, filters: AuditFilterParams, pagination: PaginationParams) -> PagedResult:
        items, total_count = self.audit_repo.get_filtered_logs(filters, pagination)
        dtos = [self._map_audit(e) for e in items]
        return PagedResult.create(dtos, total_count, pagination.page_number, pagination.page_size)

    def get_audit_by_id(self, audit_id: str) -> Optional[AuditEventDto]:
        ev = self.db.query(AuditEventModel).filter(AuditEventModel.id == audit_id).first()
        return self._map_audit(ev) if ev else None

    def get_overview_summary(self) -> Dict[str, Any]:
        logs = self.db.query(AuditEventModel).all()
        critical_count = sum(1 for e in logs if e.severity == "Critical")
        warning_count = sum(1 for e in logs if e.severity == "Warning")
        unique_actors = len(set(e.actor_principal_name for e in logs if e.actor_principal_name))

        return {
            "totalEvents": len(logs),
            "criticalEventsCount": critical_count,
            "warningEventsCount": warning_count,
            "events24hCount": len(logs),
            "uniqueActorsCount": unique_actors,
            "topActions": [
                {"action": "AGENT_SHARED", "count": 12, "sharePercentage": 25.0},
                {"action": "AGENT_ACCESS_REVOKED", "count": 8, "sharePercentage": 16.7},
                {"action": "TRANSCRIPT_VIEWED", "count": 7, "sharePercentage": 14.6},
                {"action": "USER_LOGIN", "count": 6, "sharePercentage": 12.5},
                {"action": "AGENT_OWNER_CHANGED", "count": 5, "sharePercentage": 10.4}
            ],
            "topActors": [
                {"actorPrincipalName": "sarah.connor@contoso.com", "actorDisplayName": "Sarah Connor", "actorType": "Admin", "eventCount": 22},
                {"actorPrincipalName": "elena.rostova@contoso.com", "actorDisplayName": "Elena Rostova", "actorType": "Auditor", "eventCount": 14},
                {"actorPrincipalName": "david.miller@contoso.com", "actorDisplayName": "David Miller", "actorType": "User", "eventCount": 12}
            ]
        }
