import pytest
from app.application.services.agent_service import AgentService
from app.application.dtos import ShareAgentRequest
from app.domain.enums import PrincipalType, PermissionLevel

def test_share_and_revoke_agent(db_session):
    service = AgentService(db_session)
    agent_id = "ag-10000000-0000-0000-0000-000000000001"
    actor_id = "u1000000-0000-0000-0000-000000000001"

    req = ShareAgentRequest(
        principal_type=PrincipalType.User,
        principal_id="u1000000-0000-0000-0000-000000000003",
        principal_display_name="David Miller",
        permission_level=PermissionLevel.Contributor
    )

    share = service.share_agent(agent_id, req, actor_id)
    assert share is not None
    assert share.principal_display_name == "David Miller"

    service.revoke_agent_share(agent_id, share.id, actor_id, "Test Revocation")
    updated_agent = service.get_agent_by_id(agent_id)
    revoked_share = next((s for s in updated_agent.shares if s.id == share.id), None)
    assert revoked_share is not None
    assert revoked_share.is_active == False
