import pytest
from app.infrastructure.providers.mock_providers import (
    MockMicrosoftEntraProvider, MockCopilotStudioProvider, MockDataverseProvider, MockApplicationInsightsProvider
)

def test_mock_entra_provider():
    provider = MockMicrosoftEntraProvider()
    users = provider.get_users()
    info = provider.get_tenant_info()
    assert len(users) >= 4
    assert info["displayName"] == "Contoso Enterprise Tenant"

def test_mock_copilot_provider():
    provider = MockCopilotStudioProvider()
    bots = provider.get_bots()
    envs = provider.get_environments()
    assert len(bots) >= 4
    assert len(envs) >= 2
