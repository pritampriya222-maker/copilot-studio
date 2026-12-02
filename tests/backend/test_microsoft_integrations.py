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


def test_integration_health_is_computed_from_sync_history(db_session):
    from app.application.services.integration_service import IntegrationService
    from app.persistence.models import IntegrationSourceModel, SyncJobModel

    health = IntegrationService(db_session).get_health()
    sources = db_session.query(IntegrationSourceModel).count()
    jobs = db_session.query(SyncJobModel).count()

    assert health["totalProvidersCount"] == sources
    assert health["connectedProvidersCount"] <= sources
    assert health["evaluatedAtUtc"] != "2026-10-13T14:00:00Z"
    assert health["dataFreshnessLagSeconds"] is not None and health["dataFreshnessLagSeconds"] >= 0
    if jobs:
        assert health["syncSuccessRatePercent"] == 100.0
    for p in health["providers"]:
        assert p["latencyMs"] is None or p["latencyMs"] >= 0
        assert p["externalRecordsCount"] >= 0


def test_provider_detail_and_sync_round_trip(db_session):
    from app.application.services.integration_service import IntegrationService

    service = IntegrationService(db_session)
    key = service.get_provider_metadata()[0]["providerKey"]
    assert service.get_provider(key)["providerKey"] == key
    assert service.get_provider("does-not-exist") is None
    result = service.to_sync_result(service.trigger_sync(key))
    assert result["providerKey"] == key and result["status"] == "Completed"
