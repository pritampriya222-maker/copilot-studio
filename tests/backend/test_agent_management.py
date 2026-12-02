import pytest
from app.application.services.agent_service import AgentService
from app.application.dtos import AgentFilterParams, PaginationParams

def test_get_agents_paged(db_session):
    service = AgentService(db_session)
    filters = AgentFilterParams()
    pagination = PaginationParams(page_number=1, page_size=10)
    res = service.get_agents_paged(filters, pagination)

    assert res.total_count >= 4
    assert len(res.items) >= 4

def test_get_agent_by_id(db_session):
    service = AgentService(db_session)
    agent = service.get_agent_by_id("ag-10000000-0000-0000-0000-000000000001")
    assert agent is not None
    assert agent.display_name == "IT Support Assistant"
    assert agent.primary_owner_email != ""
