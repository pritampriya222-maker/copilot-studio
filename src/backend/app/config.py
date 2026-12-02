import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    DATABASE_URL: str = os.getenv("DATABASE_CONNECTION_STRING") or os.getenv("DATABASE_URL") or "sqlite:///./enterprise_governance.db"
    PROVIDER_MODE: str = os.getenv("PROVIDER_MODE", "mock")
    MOCK_EXTERNAL_PROVIDERS: bool = os.getenv("MOCK_EXTERNAL_PROVIDERS", "true").lower() in ("true", "1", "yes")

    ENTRA_TENANT_ID: str = os.getenv("ENTRA_TENANT_ID", "contoso.onmicrosoft.com")
    ENTRA_CLIENT_ID: str = os.getenv("ENTRA_CLIENT_ID", "00000000-0000-0000-0000-000000000001")
    ENTRA_CLIENT_SECRET: str = os.getenv("ENTRA_CLIENT_SECRET", "")
    MICROSOFT_GRAPH_BASE_URL: str = os.getenv("MICROSOFT_GRAPH_BASE_URL", "https://graph.microsoft.com/v1.0")
    DATAVERSE_URL: str = os.getenv("DATAVERSE_URL", "https://contoso.api.crm.dynamics.com")
    AZURE_SUBSCRIPTION_ID: str = os.getenv("AZURE_SUBSCRIPTION_ID", "00000000-0000-0000-0000-000000000002")
    APPLICATION_INSIGHTS_WORKSPACE_ID: str = os.getenv("APPLICATION_INSIGHTS_WORKSPACE_ID", "appi-contoso-copilot-studio")

settings = Settings()
