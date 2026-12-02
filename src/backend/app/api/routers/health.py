from datetime import datetime, timezone
from fastapi import APIRouter

router = APIRouter(prefix="/health", tags=["Health"])

@router.get("")
def get_health():
    return {
        "status": "Healthy",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "version": "1.0.0",
        "services": {
            "database": "Healthy",
            "entraId": "Healthy",
            "copilotStudio": "Healthy",
            "dataverse": "Healthy",
            "applicationInsights": "Healthy"
        }
    }
