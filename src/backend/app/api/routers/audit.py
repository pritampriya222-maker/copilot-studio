from typing import Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.persistence.database import get_db
from app.application.services.audit_service import AuditService
from app.application.dtos import (
    AuditFilterParams, PaginationParams, PagedResult, AuditEventDto
)

router = APIRouter(prefix="/audit", tags=["Audit Logs"])

@router.get("", response_model=PagedResult)
def get_audit_logs(
    actorUserId: Optional[str] = Query(None, alias="actorUserId"),
    action: Optional[str] = None,
    resource: Optional[str] = None,
    agentId: Optional[str] = Query(None, alias="agentId"),
    severity: Optional[str] = None,
    pageNumber: int = Query(1, alias="pageNumber"),
    pageSize: int = Query(20, alias="pageSize"),
    db: Session = Depends(get_db)
):
    service = AuditService(db)
    filters = AuditFilterParams(
        actor_user_id=actorUserId,
        action=action,
        resource=resource,
        agent_id=agentId,
        severity=severity
    )
    pagination = PaginationParams(page_number=pageNumber, page_size=pageSize)
    return service.get_logs_paged(filters, pagination)

@router.get("/overview")
def get_audit_overview(db: Session = Depends(get_db)):
    service = AuditService(db)
    return service.get_overview_summary()

@router.get("/{id}", response_model=AuditEventDto)
def get_audit_by_id(id: str, db: Session = Depends(get_db)):
    service = AuditService(db)
    ev = service.get_audit_by_id(id)
    if not ev:
        raise HTTPException(status_code=404, detail=f"Audit event '{id}' not found.")
    return ev
