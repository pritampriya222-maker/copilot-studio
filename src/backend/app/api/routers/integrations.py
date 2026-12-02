from typing import List, Optional, Any, Dict
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.persistence.database import get_db
from app.application.services.integration_service import IntegrationService
from app.application.dtos import IntegrationSourceDto, SyncJobDto

router = APIRouter(prefix="", tags=["Integration & Sync"])

@router.get("/sync/sources", response_model=List[IntegrationSourceDto])
@router.get("/integrations/sources", response_model=List[IntegrationSourceDto])
def get_sources(db: Session = Depends(get_db)):
    service = IntegrationService(db)
    return service.get_sources()

@router.get("/sync/jobs", response_model=List[SyncJobDto])
@router.get("/integrations/jobs", response_model=List[SyncJobDto])
def get_jobs(sourceId: Optional[str] = Query(None, alias="sourceId"), db: Session = Depends(get_db)):
    service = IntegrationService(db)
    return service.get_sync_jobs(sourceId)

@router.post("/sync/trigger/{source_id}", response_model=SyncJobDto)
@router.post("/integrations/sync/{source_id}", response_model=SyncJobDto)
def trigger_sync(source_id: str, db: Session = Depends(get_db)):
    service = IntegrationService(db)
    try:
        return service.trigger_sync(source_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

@router.get("/integrations/health")
def get_integration_health(db: Session = Depends(get_db)):
    """Aggregate health of all integration sources, computed from sync history."""
    return IntegrationService(db).get_health()

@router.get("/integrations/providers")
def get_integration_providers(db: Session = Depends(get_db)):
    """Provider metadata for every integration source."""
    return IntegrationService(db).get_provider_metadata()

@router.get("/integrations/providers/{provider_key}")
def get_provider_detail(provider_key: str, db: Session = Depends(get_db)):
    provider = IntegrationService(db).get_provider(provider_key)
    if not provider:
        raise HTTPException(status_code=404, detail=f"Provider '{provider_key}' not found.")
    return provider

@router.post("/integrations/providers/{provider_key}/sync")
def trigger_provider_sync(provider_key: str, db: Session = Depends(get_db)):
    service = IntegrationService(db)
    try:
        return service.to_sync_result(service.trigger_sync(provider_key))
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

@router.post("/integrations/sync-all")
def trigger_sync_all(db: Session = Depends(get_db)):
    return IntegrationService(db).sync_all()
