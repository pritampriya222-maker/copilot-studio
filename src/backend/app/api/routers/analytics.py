from typing import Dict, Any, List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.persistence.database import get_db
from app.application.services.analytics_service import AnalyticsService
from app.application.dtos import AnalyticsOverviewDto

router = APIRouter(prefix="", tags=["Analytics & Observability Overview"])

@router.get("/analytics/overview", response_model=AnalyticsOverviewDto)
def get_analytics_overview(db: Session = Depends(get_db)):
    service = AnalyticsService(db)
    return service.get_overview()

@router.get("/observability/kpis")
def get_observability_kpis(db: Session = Depends(get_db)):
    return AnalyticsService(db).get_ecosystem_kpis()

@router.get("/analytics/agents/{id}")
def get_agent_analytics(id: str, db: Session = Depends(get_db)):
    service = AnalyticsService(db)
    return service.get_agent_analytics(id)

@router.get("/analytics/models")
def get_model_analytics(db: Session = Depends(get_db)):
    service = AnalyticsService(db)
    return service.get_model_analytics()

@router.get("/analytics/tools")
def get_tool_analytics(db: Session = Depends(get_db)):
    service = AnalyticsService(db)
    return service.get_tool_analytics()

@router.get("/analytics/users")
def get_user_analytics(db: Session = Depends(get_db)):
    service = AnalyticsService(db)
    return service.get_user_analytics()

@router.get("/analytics/errors")
def get_error_analytics(db: Session = Depends(get_db)):
    service = AnalyticsService(db)
    return service.get_error_analytics()
