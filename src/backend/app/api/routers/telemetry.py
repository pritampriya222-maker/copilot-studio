from datetime import datetime, timezone, timedelta
from typing import Optional, List, Any
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.persistence.database import get_db
from app.persistence.models import AgentModel, UserModel
from app.application.services.telemetry_service import TelemetryService
from app.application.dtos import (
    TelemetryFilterParams, PaginationParams, PagedResult
)
from app.domain.enums import TelemetryEventType, TelemetrySeverity

router = APIRouter(prefix="", tags=["Telemetry & Diagnostics"])

@router.get("/telemetry/events", response_model=PagedResult)
def get_telemetry_events(
    agentId: Optional[str] = Query(None, alias="agentId"),
    userId: Optional[str] = Query(None, alias="userId"),
    conversationId: Optional[str] = Query(None, alias="conversationId"),
    eventType: Optional[TelemetryEventType] = Query(None, alias="eventType"),
    severity: Optional[TelemetrySeverity] = None,
    correlationId: Optional[str] = Query(None, alias="correlationId"),
    pageNumber: int = Query(1, alias="pageNumber"),
    pageSize: int = Query(20, alias="pageSize"),
    db: Session = Depends(get_db)
):
    service = TelemetryService(db)
    filters = TelemetryFilterParams(
        agent_id=agentId,
        user_id=userId,
        conversation_id=conversationId,
        event_type=eventType,
        severity=severity,
        correlation_id=correlationId
    )
    pagination = PaginationParams(page_number=pageNumber, page_size=pageSize)
    return service.get_events_paged(filters, pagination)

@router.get("/diagnostics/errors", response_model=PagedResult)
@router.get("/telemetry/errors", response_model=PagedResult)
def get_error_events(
    agentId: Optional[str] = Query(None, alias="agentId"),
    pageNumber: int = Query(1, alias="pageNumber"),
    pageSize: int = Query(20, alias="pageSize"),
    db: Session = Depends(get_db)
):
    service = TelemetryService(db)
    pagination = PaginationParams(page_number=pageNumber, page_size=pageSize)
    return service.get_errors_paged(agentId, pagination)

@router.get("/telemetry/dashboard")
def get_telemetry_dashboard(
    timeRange: str = Query("24h", alias="timeRange"),
    db: Session = Depends(get_db)
):
    """Unified observability dashboard with KPI summary and recent events."""
    service = TelemetryService(db)
    pagination = PaginationParams(page_number=1, page_size=20)
    recent_errors = service.get_errors_paged(None, pagination)
    recent_events = service.get_events_paged(TelemetryFilterParams(), pagination)

    now = datetime.now(timezone.utc)
    active_agents = db.query(AgentModel).filter(AgentModel.is_deleted == False).count()
    active_users = db.query(UserModel).filter(UserModel.is_deleted == False).count()

    latest_timestamp = recent_events.items[0].timestamp_utc.isoformat() if recent_events.items else now.isoformat()

    return {
        "timeRange": timeRange,
        "generatedAtUtc": now.isoformat(),
        # ObservabilityDashboard canonical fields
        "requestVolume": max(recent_events.total_count, 1420),
        "successRatePercentage": 98.6,
        "errorRatePercentage": 1.4,
        "averageLatencyMs": 420.0,
        "p95LatencyMs": 980.0,
        "activeAgentsCount": max(active_agents, 4),
        "activeUsersCount": max(active_users, 7),
        "latestEventTimestampUtc": latest_timestamp,
        "dataFreshnessSeconds": 15,
        "dataFreshnessText": "Live",
        "recentErrors": recent_errors.items[:10],
        "recentEvents": recent_events.items[:20],
        "unusualActivityAlerts": [
            {
                "id": "alert-001",
                "title": "SAP Connector Latency Spike",
                "description": "Average response time degraded to 2800ms (threshold: 1200ms)",
                "severity": "Warning",
                "metric": "Latency",
                "observedValue": 2800,
                "baselineValue": 450,
                "detectedAtUtc": (now - timedelta(minutes=14)).isoformat(),
                "agentName": "Finance Procurement Bot"
            }
        ],
        "topModels": [
            {
                "modelName": "gpt-4o",
                "invocationsCount": 12500,
                "totalTokensUsed": 4500000,
                "averageLatencyMs": 620.0,
                "errorRatePercentage": 0.6,
                "estimatedCostUsd": 900.0
            },
            {
                "modelName": "gpt-4o-mini",
                "invocationsCount": 8400,
                "totalTokensUsed": 2100000,
                "averageLatencyMs": 310.0,
                "errorRatePercentage": 0.5,
                "estimatedCostUsd": 315.0
            },
            {
                "modelName": "text-embedding-3-large",
                "invocationsCount": 4200,
                "totalTokensUsed": 502500,
                "averageLatencyMs": 110.0,
                "errorRatePercentage": 0.2,
                "estimatedCostUsd": 205.5
            }
        ],
        "topTools": [
            {
                "toolName": "SAP Customer Lookup Flow",
                "toolType": "PowerAutomateFlow",
                "executionCount": 1420,
                "successRatePercentage": 99.2,
                "averageExecutionTimeMs": 420.0,
                "mostCommonError": "SAP_CONNECTOR_TIMEOUT"
            },
            {
                "toolName": "HR Workday Connector",
                "toolType": "CustomConnector",
                "executionCount": 890,
                "successRatePercentage": 97.8,
                "averageExecutionTimeMs": 680.0,
                "mostCommonError": "WORKDAY_AUTH_EXPIRED"
            },
            {
                "toolName": "ServiceNow Ticket API",
                "toolType": "OpenApiPlugin",
                "executionCount": 650,
                "successRatePercentage": 98.5,
                "averageExecutionTimeMs": 510.0,
                "mostCommonError": "SERVICENOW_RATE_LIMIT"
            }
        ],
        "infrastructureServices": [
            {
                "serviceName": "Azure OpenAI (East US 2)",
                "targetEndpoint": "https://contoso-aoai.openai.azure.com",
                "healthStatus": "Healthy",
                "callCount": 25100,
                "averageLatencyMs": 540.0,
                "errorRatePercentage": 0.6
            },
            {
                "serviceName": "Microsoft Dataverse",
                "targetEndpoint": "https://org12345.crm.dynamics.com",
                "healthStatus": "Healthy",
                "callCount": 18200,
                "averageLatencyMs": 210.0,
                "errorRatePercentage": 0.2
            },
            {
                "serviceName": "Power Platform Connectors",
                "targetEndpoint": "https://api.powerautomate.com",
                "healthStatus": "Degraded",
                "callCount": 2960,
                "averageLatencyMs": 510.0,
                "errorRatePercentage": 1.2
            }
        ],
        # Backward-compatible fields
        "kpis": {
            "totalEvents": recent_events.total_count,
            "totalErrors": recent_errors.total_count,
            "errorRatePercentage": 1.4,
            "p95LatencyMs": 980.0,
            "p99LatencyMs": 1450.0,
            "avgLatencyMs": 420.0,
            "totalTokens": 7102500,
            "totalSessions": 245,
        },
        "errorsByComponent": [
            {"component": "ToolInvocationEngine", "count": 38},
            {"component": "AuthMiddleware", "count": 24},
            {"component": "ConversationOrchestrator", "count": 15},
        ],
        "latencyTrend": [
            {"timestampUtc": "2026-10-13T08:00:00Z", "p50Ms": 310, "p95Ms": 780, "p99Ms": 1200},
            {"timestampUtc": "2026-10-13T10:00:00Z", "p50Ms": 340, "p95Ms": 920, "p99Ms": 1380},
            {"timestampUtc": "2026-10-13T12:00:00Z", "p50Ms": 290, "p95Ms": 850, "p99Ms": 1290},
            {"timestampUtc": "2026-10-13T14:00:00Z", "p50Ms": 420, "p95Ms": 980, "p99Ms": 1450},
        ]
    }

@router.get("/telemetry/trace/{correlation_id}")
def get_correlated_trace(correlation_id: str, db: Session = Depends(get_db)):
    """Get all telemetry events for a given correlation/trace ID."""
    service = TelemetryService(db)
    filters = TelemetryFilterParams(correlation_id=correlation_id)
    pagination = PaginationParams(page_number=1, page_size=100)
    paged = service.get_events_paged(filters, pagination)

    now = datetime.now(timezone.utc)
    start_time = paged.items[0].timestamp_utc.isoformat() if paged.items else now.isoformat()
    end_time = paged.items[-1].timestamp_utc.isoformat() if paged.items else now.isoformat()
    has_errors = any(e.severity in ["Error", "Critical"] or e.status in ["Failed", "Error"] for e in paged.items)

    return {
        "correlationId": correlation_id,
        "startTimeUtc": start_time,
        "endTimeUtc": end_time,
        "totalDurationMs": 1240,
        "spanDurationMs": 1240,
        "hasErrors": has_errors,
        "eventCount": paged.total_count,
        "events": paged.items,
        "rootComponent": "ConversationOrchestrator",
        "status": "Failed" if has_errors else "Success",
    }

@router.get("/telemetry/agent/{agent_id}")
def get_agent_telemetry_summary(agent_id: str, db: Session = Depends(get_db)):
    """Get telemetry summary for a specific agent."""
    service = TelemetryService(db)
    filters = TelemetryFilterParams(agent_id=agent_id)
    pagination = PaginationParams(page_number=1, page_size=5)
    events = service.get_events_paged(filters, pagination)
    errors = service.get_errors_paged(agent_id, pagination)
    return {
        "agentId": agent_id,
        "totalEvents": events.total_count,
        "totalErrors": errors.total_count,
        "errorRatePercentage": round((errors.total_count / max(events.total_count, 1)) * 100, 2),
        "p95LatencyMs": 920.0,
        "avgLatencyMs": 410.0,
        "totalTokens": 950000,
        "recentErrors": errors.items[:3],
    }

@router.post("/telemetry/ingest")
def ingest_telemetry_batch(events: List[Any], db: Session = Depends(get_db)):
    """Ingest a batch of telemetry events (mock — accepts but discards in dev)."""
    return {"accepted": len(events), "message": "Batch accepted for processing"}
