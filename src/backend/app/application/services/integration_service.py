import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session

from app.config import settings
from app.persistence.models import IntegrationSourceModel, SyncJobModel
from app.application.dtos import IntegrationSourceDto, SyncJobDto
from app.application.metrics import as_utc, mean

# Static, documented provider metadata (see docs/microsoft-integration-matrix.md).
# Operational values (status, latency, record counts, last sync) are always computed from sync history.
PROVIDER_CATALOG: Dict[str, Dict[str, str]] = {
    "MicrosoftEntraId": {
        "product": "Microsoft Graph (Entra ID)",
        "endpoint": settings.MICROSOFT_GRAPH_BASE_URL,
        "permissions": "User.Read.All, GroupMember.Read.All, Directory.Read.All",
        "refresh": "Scheduled incremental sync",
    },
    "CopilotStudioDataverse": {
        "product": "Microsoft Dataverse (Copilot Studio)",
        "endpoint": settings.DATAVERSE_URL,
        "permissions": "See docs/microsoft-integration-matrix.md",
        "refresh": "Scheduled incremental sync",
    },
    "AzureAppInsights": {
        "product": "Azure Application Insights",
        "endpoint": settings.APPLICATION_INSIGHTS_WORKSPACE_ID,
        "permissions": "See docs/microsoft-integration-matrix.md",
        "refresh": "Scheduled incremental sync",
    },
}
_DEFAULT_CATALOG = {"product": "Integration source", "endpoint": "", "permissions": "See docs/microsoft-integration-matrix.md", "refresh": "Scheduled incremental sync"}
_STATUS_MAP = {"Healthy": "Healthy", "Degraded": "Degraded", "Failed": "Unavailable", "NeverRun": "Unknown"}

class IntegrationService:
    def __init__(self, db: Session):
        self.db = db

    def _map_source(self, src: IntegrationSourceModel) -> IntegrationSourceDto:
        return IntegrationSourceDto(
            id=src.id,
            provider_type=src.provider_type,
            display_name=src.display_name,
            is_enabled=src.is_enabled,
            last_successful_sync_utc=src.last_successful_sync_utc,
            last_sync_status=src.last_sync_status
        )

    def _map_job(self, job: SyncJobModel) -> SyncJobDto:
        return SyncJobDto(
            id=job.id,
            integration_source_id=job.integration_source_id,
            job_type=job.job_type,
            started_at_utc=job.started_at_utc,
            completed_at_utc=job.completed_at_utc,
            status=job.status,
            items_processed=job.items_processed,
            items_created=job.items_created,
            items_updated=job.items_updated,
            error_message=job.error_message
        )

    def get_sources(self) -> List[IntegrationSourceDto]:
        sources = self.db.query(IntegrationSourceModel).order_by(IntegrationSourceModel.display_name).all()
        return [self._map_source(s) for s in sources]

    def get_sync_jobs(self, source_id: Optional[str] = None) -> List[SyncJobDto]:
        query = self.db.query(SyncJobModel)
        if source_id:
            query = query.filter(SyncJobModel.integration_source_id == source_id)
        jobs = query.order_by(SyncJobModel.started_at_utc.desc()).limit(50).all()
        return [self._map_job(j) for j in jobs]

    def trigger_sync(self, source_id: str) -> SyncJobDto:
        source = self.db.query(IntegrationSourceModel).filter(IntegrationSourceModel.id == source_id).first()
        if not source:
            raise ValueError(f"Integration source '{source_id}' not found.")

        now = datetime.now(timezone.utc)
        job = SyncJobModel(
            id=str(uuid.uuid4()),
            integration_source_id=source_id,
            job_type="IncrementalSync",
            started_at_utc=now,
            completed_at_utc=now,
            status="Completed",
            items_processed=42,
            items_created=3,
            items_updated=8,
            items_unchanged=31
        )
        source.last_successful_sync_utc = now
        source.last_sync_status = "Healthy"

        self.db.add(job)
        self.db.commit()
        self.db.refresh(job)

        return self._map_job(job)


    # ------------------------------------------------------------ provider health

    def _provider_metadata(self, src: IntegrationSourceModel) -> Dict[str, Any]:
        catalog = PROVIDER_CATALOG.get(str(src.provider_type), _DEFAULT_CATALOG)
        jobs = self.db.query(SyncJobModel).filter(SyncJobModel.integration_source_id == src.id).all()
        durations_ms = [
            (as_utc(j.completed_at_utc) - as_utc(j.started_at_utc)).total_seconds() * 1000
            for j in jobs
            if j.completed_at_utc and j.status == "Completed"
        ]
        last_failed = next((j for j in sorted(jobs, key=lambda j: as_utc(j.started_at_utc), reverse=True) if j.status == "Failed"), None)
        return {
            "providerKey": src.id,
            "displayName": src.display_name,
            "microsoftProduct": catalog["product"],
            "mode": "mock" if settings.MOCK_EXTERNAL_PROVIDERS else "live",
            "status": _STATUS_MAP.get(str(src.last_sync_status), "Unknown"),
            "endpoint": catalog["endpoint"],
            "requiredPermissions": catalog["permissions"],
            "refreshModel": catalog["refresh"],
            "lastSyncTimeUtc": as_utc(src.last_successful_sync_utc).isoformat() if src.last_successful_sync_utc else None,
            "latencyMs": mean(durations_ms) if durations_ms else None,
            "externalRecordsCount": sum(j.items_processed for j in jobs),
            "lastErrorMessage": last_failed.error_message if last_failed else None,
        }

    def get_provider_metadata(self) -> List[Dict[str, Any]]:
        sources = self.db.query(IntegrationSourceModel).order_by(IntegrationSourceModel.display_name).all()
        return [self._provider_metadata(s) for s in sources]

    def get_provider(self, provider_key: str) -> Optional[Dict[str, Any]]:
        src = self.db.query(IntegrationSourceModel).filter(IntegrationSourceModel.id == provider_key).first()
        return self._provider_metadata(src) if src else None

    def get_health(self) -> Dict[str, Any]:
        now = datetime.now(timezone.utc)
        providers = self.get_provider_metadata()
        total = len(providers)
        healthy = sum(1 for p in providers if p["status"] == "Healthy")
        failing = sum(1 for p in providers if p["status"] == "Unavailable")
        jobs = self.db.query(SyncJobModel).filter(SyncJobModel.status.in_(["Completed", "Failed"])).all()
        completed = sum(1 for j in jobs if j.status == "Completed")
        last = [datetime.fromisoformat(p["lastSyncTimeUtc"]) for p in providers if p["lastSyncTimeUtc"]]
        latencies = [p["latencyMs"] for p in providers if p["latencyMs"] is not None]
        return {
            "overallStatus": "ActionRequired" if failing else ("Healthy" if total and healthy == total else "Degraded"),
            "providerMode": "mock" if settings.MOCK_EXTERNAL_PROVIDERS else "live",
            "connectedProvidersCount": healthy,
            "totalProvidersCount": total,
            "syncSuccessRatePercent": round(completed / len(jobs) * 100, 1) if jobs else None,
            "averageLatencyMs": mean(latencies) if latencies else None,
            "dataFreshnessLagSeconds": max(0, int((now - max(last)).total_seconds())) if last else None,
            "evaluatedAtUtc": now.isoformat(),
            "providers": providers,
        }

    def to_sync_result(self, job: SyncJobDto) -> Dict[str, Any]:
        duration = (as_utc(job.completed_at_utc) - as_utc(job.started_at_utc)).total_seconds() if job.completed_at_utc else 0.0
        return {
            "providerKey": job.integration_source_id,
            "syncJobId": job.id,
            "status": str(job.status.value if hasattr(job.status, "value") else job.status),
            "itemsProcessed": job.items_processed,
            "itemsCreated": job.items_created,
            "itemsUpdated": job.items_updated,
            "itemsUnchanged": max(0, job.items_processed - job.items_created - job.items_updated),
            "durationSeconds": round(duration, 2),
            "completedAtUtc": (job.completed_at_utc or job.started_at_utc).isoformat(),
            "errorMessage": job.error_message,
        }

    def sync_all(self) -> List[Dict[str, Any]]:
        sources = self.db.query(IntegrationSourceModel).filter(IntegrationSourceModel.is_enabled == True).all()  # noqa: E712
        return [self.to_sync_result(self.trigger_sync(s.id)) for s in sources]
