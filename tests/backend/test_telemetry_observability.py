import pytest
from app.application.services.telemetry_service import TelemetryService
from app.application.dtos import TelemetryFilterParams, PaginationParams

def test_telemetry_events_query(db_session):
    service = TelemetryService(db_session)
    filters = TelemetryFilterParams()
    pagination = PaginationParams(page_number=1, page_size=10)
    res = service.get_events_paged(filters, pagination)
    assert res.total_count >= 1

def test_telemetry_errors_query(db_session):
    service = TelemetryService(db_session)
    pagination = PaginationParams(page_number=1, page_size=10)
    res = service.get_errors_paged(None, pagination)
    assert res.total_count >= 1
