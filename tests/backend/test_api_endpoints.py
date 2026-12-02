import pytest

def test_health_endpoint(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "Healthy"

def test_agents_endpoint(client):
    response = client.get("/api/agents")
    assert response.status_code == 200
    data = response.json()
    assert "items" in data
    assert data["totalCount"] >= 4

def test_agent_detail_endpoint(client):
    response = client.get("/api/agents/ag-10000000-0000-0000-0000-000000000001")
    assert response.status_code == 200
    data = response.json()
    assert data["displayName"] == "IT Support Assistant"

def test_conversations_endpoint(client):
    response = client.get("/api/conversations")
    assert response.status_code == 200
    data = response.json()
    assert data["totalCount"] >= 2

def test_conversation_detail_endpoint(client):
    response = client.get("/api/conversations/c1000000-0000-0000-0000-000000000001")
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == "c1000000-0000-0000-0000-000000000001"
    assert "messages" in data
    assert "transcript" in data

def test_telemetry_dashboard_endpoint(client):
    response = client.get("/api/telemetry/dashboard")
    assert response.status_code == 200
    data = response.json()
    assert "requestVolume" in data
    assert "topModels" in data
    assert "topTools" in data
    assert "infrastructureServices" in data

def test_analytics_overview_endpoint(client):
    response = client.get("/api/analytics/overview")
    assert response.status_code == 200
    data = response.json()
    assert "totalSessions" in data
    assert "agentAnalytics" in data
    assert "userAnalytics" in data
    assert "modelAnalytics" in data
    assert "toolAnalytics" in data
    assert "errorAnalytics" in data

def test_audit_logs_endpoint(client):
    response = client.get("/api/audit")
    assert response.status_code == 200
    data = response.json()
    assert data["totalCount"] >= 2

def test_rbac_roles_endpoint(client):
    response = client.get("/api/rbac/roles")
    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 4

def test_users_endpoint(client):
    response = client.get("/api/users")
    assert response.status_code == 200
    data = response.json()
    assert data["totalCount"] >= 7
