import json
import uuid
from datetime import datetime, timezone
from typing import Optional, List
from sqlalchemy.orm import Session

from app.persistence.models import ConversationModel, TranscriptModel, AuditEventModel
from app.persistence.repositories import ConversationRepository, UserRepository, AuditRepository
from app.application.services.authorization_service import AuthorizationService
from app.application.dtos import (
    ConversationFilterParams, PaginationParams, PagedResult, ConversationDto,
    ChatMessageDto, TranscriptDto
)

class ConversationService:
    def __init__(self, db: Session):
        self.db = db
        self.conv_repo = ConversationRepository(db)
        self.user_repo = UserRepository(db)
        self.audit_repo = AuditRepository(db)
        self.auth_service = AuthorizationService(db)

    def _parse_json_safe(self, value: Optional[str]):
        if not value:
            return None
        try:
            return json.loads(value)
        except Exception:
            return None

    def _map_conversation(self, conv: ConversationModel, can_unmask_pii: bool = False) -> ConversationDto:
        msg_dtos = []
        for m in (conv.messages or []):
            p_tokens = m.prompt_tokens or 0
            c_tokens = m.completion_tokens or 0
            total_tokens = (p_tokens + c_tokens) if (p_tokens or c_tokens) else m.token_count_estimate

            tool_calls = self._parse_json_safe(m.tool_calls_json) if hasattr(m, 'tool_calls_json') else None
            knowledge_sources = self._parse_json_safe(m.knowledge_sources_json) if hasattr(m, 'knowledge_sources_json') else None
            telemetry_event_ids = self._parse_json_safe(m.telemetry_event_ids_json) if hasattr(m, 'telemetry_event_ids_json') else None

            msg_dtos.append(ChatMessageDto(
                id=m.id,
                conversation_id=m.conversation_id,
                sender_type=m.sender_type,
                timestamp_utc=m.timestamp_utc,
                content_snippet=m.content_snippet,
                token_count_estimate=m.token_count_estimate,
                latency_ms=m.latency_ms,
                model_name=m.model_name,
                prompt_tokens=m.prompt_tokens,
                completion_tokens=m.completion_tokens,
                total_tokens=total_tokens,
                correlation_id=m.correlation_id if hasattr(m, 'correlation_id') else conv.correlation_id,
                tool_calls=tool_calls if isinstance(tool_calls, list) else None,
                knowledge_sources=knowledge_sources if isinstance(knowledge_sources, list) else None,
                telemetry_event_ids=telemetry_event_ids if isinstance(telemetry_event_ids, list) else None
            ))

        transcript_dto = None
        if hasattr(conv, 'transcript') and conv.transcript:
            tr = conv.transcript
            raw_or_masked = tr.raw_transcript_json if can_unmask_pii else tr.masked_transcript_json
            transcript_dto = TranscriptDto(
                id=tr.id,
                conversation_id=tr.conversation_id,
                agent_id=conv.agent_id,
                agent_name=conv.agent.display_name if conv.agent else "",
                user_name=conv.user.display_name if conv.user else "Anonymous User",
                external_identifier=tr.external_identifier,
                raw_transcript_json=raw_or_masked or tr.masked_transcript_json or "",
                masked_transcript_json=tr.masked_transcript_json or "",
                data_classification=tr.data_classification or "Internal",
                is_redacted=tr.is_redacted,
                has_pii_detected=tr.has_pii_detected,
                pii_entities_count=tr.pii_entities_count,
                language=tr.language or "en-US",
                last_audited_access_utc=tr.last_audited_access_utc
            )

        return ConversationDto(
            id=conv.id,
            agent_id=conv.agent_id,
            agent_name=conv.agent.display_name if conv.agent else "",
            user_id=conv.user_id,
            user_name=conv.user.display_name if conv.user else "Anonymous User",
            user_email=conv.user.email if conv.user else "",
            external_identifier=conv.external_identifier,
            correlation_id=conv.correlation_id,
            channel=conv.channel,
            started_at_utc=conv.started_at_utc,
            ended_at_utc=conv.ended_at_utc,
            duration_ms=conv.duration_ms,
            message_count=conv.message_count,
            status=conv.status,
            outcome=conv.outcome,
            sentiment_score=conv.sentiment_score,
            user_satisfaction_rating=conv.user_satisfaction_rating,
            has_pii_detected=conv.has_pii_detected,
            messages=msg_dtos,
            is_transcript_access_allowed=True,
            is_audit_logged=True,
            transcript=transcript_dto
        )

    def get_conversation_by_id(self, conversation_id: str, actor_user_id: Optional[str] = None) -> Optional[ConversationDto]:
        conv = self.conv_repo.get_by_id(conversation_id)
        if not conv:
            return None
        can_unmask = self.auth_service.can_user_unmask_pii(actor_user_id) if actor_user_id else False
        return self._map_conversation(conv, can_unmask_pii=can_unmask)

    def get_conversations_paged(self, filters: ConversationFilterParams, pagination: PaginationParams) -> PagedResult:
        items, total_count = self.conv_repo.get_filtered_conversations(filters, pagination)
        dtos = [self._map_conversation(c) for c in items]
        return PagedResult.create(dtos, total_count, pagination.page_number, pagination.page_size)

    def get_transcript(self, conversation_id: str, actor_user_id: str) -> Optional[TranscriptDto]:
        conv = self.conv_repo.get_with_transcript(conversation_id)
        if not conv or not conv.transcript:
            return None

        tr = conv.transcript

        can_unmask = self.auth_service.can_user_unmask_pii(actor_user_id)
        raw_or_masked = tr.raw_transcript_json if can_unmask else tr.masked_transcript_json

        # Audit view event
        actor_user = self.user_repo.get_by_id(actor_user_id)
        audit = AuditEventModel(
            id=str(uuid.uuid4()),
            timestamp_utc=datetime.now(timezone.utc),
            actor_user_id=actor_user_id,
            actor_principal_name=actor_user.user_principal_name if actor_user else "",
            actor_type="User",
            actor_ip_address="127.0.0.1",
            action="TRANSCRIPT_VIEWED",
            resource="Transcript",
            resource_id=tr.id,
            target=conv.external_identifier,
            source="Application",
            correlation_id=str(uuid.uuid4()),
            severity="Information" if not can_unmask else "Warning",
            agent_id=conv.agent_id,
            agent_name=conv.agent.display_name if conv.agent else "",
            metadata_json=f'{{"PiiUnmasked":{str(can_unmask).lower()}}}'
        )
        self.db.add(audit)
        self.db.commit()

        return TranscriptDto(
            id=tr.id,
            conversation_id=tr.conversation_id,
            agent_id=conv.agent_id,
            agent_name=conv.agent.display_name if conv.agent else "",
            user_name=conv.user.display_name if conv.user else "Anonymous User",
            external_identifier=tr.external_identifier,
            raw_transcript_json=raw_or_masked,
            masked_transcript_json=tr.masked_transcript_json,
            data_classification=tr.data_classification,
            is_redacted=tr.is_redacted,
            has_pii_detected=tr.has_pii_detected,
            pii_entities_count=tr.pii_entities_count,
            language=tr.language
        )
