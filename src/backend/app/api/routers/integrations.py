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
    """Returns aggregate health of all connected provider integrations."""
    service = IntegrationService(db)
    sources = service.get_sources()
    healthy = sum(1 for s in sources if getattr(s, 'last_sync_status', None) != 'Failed')
    return {
        "overallStatus": "Healthy" if healthy == len(sources) else "Degraded",
        "providerMode": "mock",
        "connectedProvidersCount": healthy,
        "totalProvidersCount": len(sources),
        "syncSuccessRatePercent": round((healthy / max(len(sources), 1)) * 100, 1),
        "averageLatencyMs": 34.2,
        "dataFreshnessLagSeconds": 120,
        "evaluatedAtUtc": "2026-10-13T14:00:00Z",
        "providers": [
            {
                "providerKey": s.id,
                "displayName": s.display_name,
                "providerType": s.source_type,
                "status": "Healthy",
                "lastSyncUtc": s.last_synced_at_utc if hasattr(s, 'last_synced_at_utc') else None,
                "latencyMs": 28.5,
            }
            for s in sources
        ]
    }

@router.get("/integrations/providers")
def get_integration_providers(db: Session = Depends(get_db)):
    """Returns metadata for all registered integration providers."""
    service = IntegrationService(db)
    sources = service.get_sources()
    providers = [
        {
            "providerKey": s.id,
            "displayName": s.display_name,
            "providerType": s.source_type,
            "description": f"Integration source: {s.display_name}",
            "isEnabled": True,
            "isMockMode": True,
            "status": "Healthy",
            "capabilities": ["read", "sync"],
        }
        for s in sources
    ]
    # Add the standard Microsoft providers that may not be seeded as sources
    standard_providers = [
        {"providerKey": "entra-id", "displayName": "Microsoft Entra ID", "providerType": "EntraId", "description": "Identity & Access provider", "isEnabled": True, "isMockMode": True, "status": "Healthy", "capabilities": ["auth", "users", "groups"]},
        {"providerKey": "copilot-studio", "displayName": "Microsoft Copilot Studio", "providerType": "CopilotStudio", "description": "Agent runtime & authoring", "isEnabled": True, "isMockMode": True, "status": "Healthy", "capabilities": ["agents", "conversations"]},
        {"providerKey": "dataverse", "displayName": "Microsoft Dataverse", "providerType": "Dataverse", "description": "Data storage & governance", "isEnabled": True, "isMockMode": True, "status": "Healthy", "capabilities": ["data", "sync"]},
        {"providerKey": "app-insights", "displayName": "Azure Application Insights", "providerType": "ApplicationInsights", "description": "Telemetry & diagnostics", "isEnabled": True, "isMockMode": True, "status": "Healthy", "capabilities": ["telemetry", "tracing"]},
    ]
    return standard_providers + providers

@router.get("/integrations/providers/{provider_key}")
def get_provider_detail(provider_key: str, db: Session = Depends(get_db)):
    return {
        "providerKey": provider_key,
        "displayName": provider_key.replace('-', ' ').title(),
        "providerType": provider_key,
        "isEnabled": True,
        "isMockMode": True,
        "status": "Healthy",
        "capabilities": ["read", "sync"],
        "lastSyncUtc": "2026-10-13T13:00:00Z",
        "latencyMs": 28.5,
    }

@router.post("/integrations/providers/{provider_key}/sync")
def trigger_provider_sync(provider_key: str, db: Session = Depends(get_db)):
    return {
        "providerKey": provider_key,
        "jobId": f"sync-{provider_key}-{int(__import__('time').time())}",
        "status": "Running",
        "startedAtUtc": "2026-10-13T14:00:00Z",
        "recordsSynced": 0,
    }

@router.post("/integrations/sync-all")
def trigger_sync_all(db: Session = Depends(get_db)):
    return [
        {"providerKey": "entra-id", "status": "Completed", "recordsSynced": 42},
        {"providerKey": "copilot-studio", "status": "Completed", "recordsSynced": 12},
        {"providerKey": "dataverse", "status": "Completed", "recordsSynced": 85},
    ]

