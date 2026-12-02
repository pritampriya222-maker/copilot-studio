import pytest
from app.application.services.integration_service import IntegrationService

def test_get_sources(db_session):
    service = IntegrationService(db_session)
    sources = service.get_sources()
    assert len(sources) >= 3

def test_trigger_sync(db_session):
    service = IntegrationService(db_session)
    sources = service.get_sources()
    source_id = sources[0].id
    job = service.trigger_sync(source_id)
    assert job.status == "Completed"
    assert job.items_processed > 0
