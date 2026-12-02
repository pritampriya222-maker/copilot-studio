from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.persistence.database import get_db
from app.api.deps import get_current_user_id
from app.application.services.conversation_service import ConversationService
from app.application.dtos import (
    ConversationFilterParams, PaginationParams, PagedResult, ConversationDto, TranscriptDto
)
from app.domain.enums import ConversationStatus, ConversationOutcome

router = APIRouter(prefix="/conversations", tags=["Conversations"])

@router.get("", response_model=PagedResult)
def get_conversations(
    agentId: Optional[str] = Query(None, alias="agentId"),
    userId: Optional[str] = Query(None, alias="userId"),
    status: Optional[ConversationStatus] = None,
    outcome: Optional[ConversationOutcome] = None,
    channel: Optional[str] = None,
    hasPiiOnly: Optional[bool] = Query(None, alias="hasPiiOnly"),
    pageNumber: int = Query(1, alias="pageNumber"),
    pageSize: int = Query(20, alias="pageSize"),
    db: Session = Depends(get_db)
):
    service = ConversationService(db)
    filters = ConversationFilterParams(
        agent_id=agentId,
        user_id=userId,
        status=status,
        outcome=outcome,
        channel=channel,
        has_pii_only=hasPiiOnly
    )
    pagination = PaginationParams(page_number=pageNumber, page_size=pageSize)
    return service.get_conversations_paged(filters, pagination)

@router.get("/{id}", response_model=ConversationDto)
def get_conversation_by_id(
    id: str,
    actor_user_id: str = Depends(get_current_user_id),
    db: Session = Depends(get_db)
):
    service = ConversationService(db)
    conv = service.get_conversation_by_id(id, actor_user_id)
    if not conv:
        raise HTTPException(status_code=404, detail=f"Conversation '{id}' not found.")
    return conv

@router.get("/{id}/transcript", response_model=TranscriptDto)
def get_conversation_transcript(
    id: str,
    actor_user_id: str = Depends(get_current_user_id),
    db: Session = Depends(get_db)
):
    service = ConversationService(db)
    transcript = service.get_transcript(id, actor_user_id)
    if not transcript:
        raise HTTPException(status_code=404, detail=f"Transcript for conversation '{id}' not found.")
    return transcript
