import pytest
from app.application.services.analytics_service import AnalyticsService

def test_analytics_overview(db_session):
    service = AnalyticsService(db_session)
    overview = service.get_overview()
    assert overview.active_agents_count >= 4
    assert overview.total_conversations_count >= 2

def test_model_analytics(db_session):
    service = AnalyticsService(db_session)
    models = service.get_model_analytics()
    assert len(models) >= 3
    assert any(m["modelName"] == "gpt-4o" for m in models)
