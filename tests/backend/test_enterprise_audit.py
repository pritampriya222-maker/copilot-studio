import pytest
from app.application.services.audit_service import AuditService
from app.application.dtos import AuditFilterParams, PaginationParams

def test_audit_logs_query(db_session):
    service = AuditService(db_session)
    filters = AuditFilterParams()
    pagination = PaginationParams(page_number=1, page_size=10)
    res = service.get_logs_paged(filters, pagination)
    assert res.total_count >= 2

def test_audit_overview(db_session):
    service = AuditService(db_session)
    overview = service.get_overview_summary()
    assert overview["totalEvents"] >= 2
    assert "topActions" in overview
