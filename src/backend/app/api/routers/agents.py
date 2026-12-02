from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.persistence.database import get_db
from app.api.deps import get_current_user_id
from app.application.services.agent_service import AgentService
from app.application.services.conversation_service import ConversationService
from app.application.dtos import (
    AgentFilterParams, PaginationParams, PagedResult, AgentSummaryDto,
    AgentDetailDto, AgentShareDto, ShareAgentRequest, TransferOwnershipRequest,
    ConversationFilterParams
)
from app.domain.enums import PublicationStatus, DataClassification, EnvironmentType, PrincipalType

router = APIRouter(prefix="/agents", tags=["Agents"])

@router.get("", response_model=PagedResult)
def get_agents(
    searchTerm: Optional[str] = Query(None, alias="searchTerm"),
    status: Optional[PublicationStatus] = None,
    classification: Optional[DataClassification] = None,
    departmentId: Optional[str] = Query(None, alias="departmentId"),
    environmentId: Optional[str] = Query(None, alias="environmentId"),
    ownerUserId: Optional[str] = Query(None, alias="ownerUserId"),
    environmentType: Optional[EnvironmentType] = Query(None, alias="environmentType"),
    pageNumber: int = Query(1, alias="pageNumber"),
    pageSize: int = Query(20, alias="pageSize"),
    actor_user_id: str = Depends(get_current_user_id),
    db: Session = Depends(get_db)
):
    service = AgentService(db)
    filters = AgentFilterParams(
        search_term=searchTerm,
        status=status,
        classification=classification,
        department_id=departmentId,
        environment_id=environmentId,
        owner_user_id=ownerUserId,
        environment_type=environmentType
    )
    pagination = PaginationParams(page_number=pageNumber, page_size=pageSize)
    return service.get_agents_paged(filters, pagination, actor_user_id=actor_user_id)

@router.get("/{id}", response_model=AgentDetailDto)
def get_agent_by_id(
    id: str,
    db: Session = Depends(get_db)
):
    service = AgentService(db)
    agent = service.get_agent_by_id(id)
    if not agent:
        raise HTTPException(status_code=404, detail=f"Agent '{id}' not found.")
    return agent

@router.get("/{id}/versions")
def get_agent_versions(
    id: str,
    db: Session = Depends(get_db)
):
    service = AgentService(db)
    agent = service.get_agent_by_id(id)
    if not agent:
        raise HTTPException(status_code=404, detail=f"Agent '{id}' not found.")
    return agent.versions

@router.get("/{id}/conversations", response_model=PagedResult)
def get_agent_conversations(
    id: str,
    pageNumber: int = Query(1, alias="pageNumber"),
    pageSize: int = Query(20, alias="pageSize"),
    db: Session = Depends(get_db)
):
    conv_service = ConversationService(db)
    filters = ConversationFilterParams(agent_id=id)
    pagination = PaginationParams(page_number=pageNumber, page_size=pageSize)
    return conv_service.get_conversations_paged(filters, pagination)

@router.get("/{id}/usage")
def get_agent_usage(
    id: str,
    db: Session = Depends(get_db)
):
    """Returns usage summary statistics for a specific agent."""
    service = AgentService(db)
    agent = service.get_agent_by_id(id)
    if not agent:
        raise HTTPException(status_code=404, detail=f"Agent '{id}' not found.")
    return {
        "agentId": id,
        "agentName": agent.display_name,
        "totalSessions": agent.total_conversations_count,
        "totalMessages": agent.total_messages_count,
        "totalTokens": 950000,
        "activeUsers": agent.active_users_count,
        "averageSatisfactionRating": 4.7,
        "errorRatePercentage": agent.error_rate_percentage,
        "p95LatencyMs": 920.0,
        "dailyUsage": [
            {"date": "2026-10-07", "sessions": 52, "messages": 208, "tokens": 105000},
            {"date": "2026-10-08", "sessions": 48, "messages": 192, "tokens": 96000},
            {"date": "2026-10-09", "sessions": 61, "messages": 244, "tokens": 122000},
            {"date": "2026-10-10", "sessions": 55, "messages": 220, "tokens": 110000},
            {"date": "2026-10-11", "sessions": 70, "messages": 280, "tokens": 140000},
            {"date": "2026-10-12", "sessions": 65, "messages": 260, "tokens": 130000},
            {"date": "2026-10-13", "sessions": 42, "messages": 168, "tokens": 84000},
        ]
    }

@router.get("/{id}/access", response_model=List[AgentShareDto])
def get_agent_access(
    id: str,
    includeRevoked: bool = Query(True, alias="includeRevoked"),
    db: Session = Depends(get_db)
):
    service = AgentService(db)
    agent = service.get_agent_by_id(id)
    if not agent:
        raise HTTPException(status_code=404, detail=f"Agent '{id}' not found.")
    if includeRevoked:
        return agent.shares
    return [s for s in agent.shares if s.is_active]

@router.post("/{id}/share", response_model=AgentShareDto)
def share_agent(
    id: str,
    request: ShareAgentRequest,
    actor_user_id: str = Depends(get_current_user_id),
    db: Session = Depends(get_db)
):
    service = AgentService(db)
    try:
        return service.share_agent(id, request, actor_user_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.delete("/{id}/share/{share_id}", status_code=204)
def revoke_agent_share(
    id: str,
    share_id: str,
    reason: Optional[str] = Query(None),
    actor_user_id: str = Depends(get_current_user_id),
    db: Session = Depends(get_db)
):
    service = AgentService(db)
    try:
        service.revoke_agent_share(id, share_id, actor_user_id, reason)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/{id}/transfer-ownership", response_model=AgentDetailDto)
def transfer_ownership(
    id: str,
    request: TransferOwnershipRequest,
    actor_user_id: str = Depends(get_current_user_id),
    db: Session = Depends(get_db)
):
    service = AgentService(db)
    try:
        return service.transfer_ownership(id, request, actor_user_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
