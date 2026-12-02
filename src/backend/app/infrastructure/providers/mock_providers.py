from datetime import datetime, timezone
from typing import List, Dict, Any

class MockMicrosoftEntraProvider:
    def get_tenant_info(self) -> Dict[str, Any]:
        return {
            "tenantId": "contoso.onmicrosoft.com",
            "displayName": "Contoso Enterprise Tenant",
            "primaryDomain": "contoso.com"
        }

    def get_users(self) -> List[Dict[str, Any]]:
        return [
            {"id": "u1000000-0000-0000-0000-000000000001", "displayName": "Sarah Connor", "userPrincipalName": "sarah.connor@contoso.com", "jobTitle": "Chief Information Security Officer"},
            {"id": "u1000000-0000-0000-0000-000000000002", "displayName": "Alex Johnson", "userPrincipalName": "alex.johnson@contoso.com", "jobTitle": "Lead AI Architect"},
            {"id": "u1000000-0000-0000-0000-000000000003", "displayName": "David Miller", "userPrincipalName": "david.miller@contoso.com", "jobTitle": "Financial Systems Analyst"},
            {"id": "u1000000-0000-0000-0000-000000000004", "displayName": "Elena Rostova", "userPrincipalName": "elena.rostova@contoso.com", "jobTitle": "Lead Compliance Auditor"}
        ]

class MockCopilotStudioProvider:
    def get_environments(self) -> List[Dict[str, Any]]:
        return [
            {"id": "env-prod-001", "displayName": "Contoso Production Environment", "region": "us-east", "isGoverned": True},
            {"id": "env-sandbox-001", "displayName": "Innovation Sandbox", "region": "us-west", "isGoverned": True}
        ]

    def get_bots(self) -> List[Dict[str, Any]]:
        return [
            {"id": "ag-10000000-0000-0000-0000-000000000001", "displayName": "IT Support Assistant", "publicationStatus": "Published"},
            {"id": "ag-10000000-0000-0000-0000-000000000002", "displayName": "Finance Procurement Bot", "publicationStatus": "Published"},
            {"id": "ag-10000000-0000-0000-0000-000000000003", "displayName": "HR Policy & Onboarding Guide", "publicationStatus": "Published"},
            {"id": "ag-10000000-0000-0000-0000-000000000004", "displayName": "Legal Contract Auditor", "publicationStatus": "Draft"}
        ]

class MockDataverseProvider:
    def get_transcripts(self) -> List[Dict[str, Any]]:
        return [
            {"id": "tr-001", "hasPii": False, "classification": "Internal"}
        ]

class MockApplicationInsightsProvider:
    def get_telemetry_events(self) -> List[Dict[str, Any]]:
        return [
            {"id": "tel-001", "eventType": "AgentRequest", "status": "Success"}
        ]
