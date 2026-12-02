import pytest
from app.application.services.authorization_service import AuthorizationService

def test_admin_has_read_all_permissions(db_session):
    auth_service = AuthorizationService(db_session)
    admin_id = "u1000000-0000-0000-0000-000000000001" # Sarah Connor
    can_view = auth_service.can_user_view_agent(admin_id, "ag-10000000-0000-0000-0000-000000000004")
    assert can_view == True

def test_unmask_pii_permission(db_session):
    auth_service = AuthorizationService(db_session)
    auditor_id = "u1000000-0000-0000-0000-000000000004" # Elena Rostova
    emp_id = "u1000000-0000-0000-0000-000000000006" # Rachel Chen

    assert auth_service.can_user_unmask_pii(auditor_id) == True
    assert auth_service.can_user_unmask_pii(emp_id) == False
