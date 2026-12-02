from typing import Optional
from sqlalchemy.orm import Session

from app.persistence.models import TelemetryEventModel, ErrorEventModel
from app.persistence.repositories import TelemetryRepository
from app.application.dtos import (
    TelemetryFilterParams, PaginationParams, PagedResult, TelemetryEventDto, ErrorEventDto
)

class TelemetryService:
    def __init__(self, db: Session):
        self.db = db
        self.telemetry_repo = TelemetryRepository(db)

    def _map_event(self, ev: TelemetryEventModel) -> TelemetryEventDto:
        return TelemetryEventDto(
            id=ev.id,
            agent_id=ev.agent_id,
            agent_name=ev.agent.display_name if ev.agent else "",
            user_id=ev.user_id,
            user_name=ev.user.display_name if ev.user else "",
            conversation_id=ev.conversation_id,
            timestamp_utc=ev.timestamp_utc,
            correlation_id=ev.correlation_id,
            event_type=ev.event_type,
            severity=ev.severity,
            duration_ms=ev.duration_ms,
            status=ev.status,
            source=ev.source,
            model_name=ev.model_name,
            prompt_tokens=ev.prompt_tokens,
            completion_tokens=ev.completion_tokens,
            total_tokens=ev.total_tokens,
            tool_name=ev.tool_name,
            tool_type=ev.tool_type,
            error_code=ev.error_code,
            error_message=ev.error_message
        )

    def _map_error(self, err: ErrorEventModel) -> ErrorEventDto:
        return ErrorEventDto(
            id=err.id,
            agent_id=err.agent_id,
            agent_name=err.agent.display_name if err.agent else "",
            conversation_id=err.conversation_id,
            external_identifier=err.external_identifier,
            trace_id=err.trace_id,
            error_code=err.error_code,
            message=err.message,
            component=err.component,
            stack_trace=err.stack_trace,
            is_resolved=err.is_resolved,
            timestamp_utc=err.created_at_utc
        )

    def get_events_paged(self, filters: TelemetryFilterParams, pagination: PaginationParams) -> PagedResult:
        items, total_count = self.telemetry_repo.get_filtered_events(filters, pagination)
        dtos = [self._map_event(e) for e in items]
        return PagedResult.create(dtos, total_count, pagination.page_number, pagination.page_size)

    def get_errors_paged(self, agent_id: Optional[str], pagination: PaginationParams) -> PagedResult:
        items, total_count = self.telemetry_repo.get_filtered_errors(agent_id, pagination)
        dtos = [self._map_error(e) for e in items]
        return PagedResult.create(dtos, total_count, pagination.page_number, pagination.page_size)
