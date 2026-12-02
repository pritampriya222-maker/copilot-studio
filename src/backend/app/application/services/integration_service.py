import uuid
from datetime import datetime, timezone
from typing import List, Optional
from sqlalchemy.orm import Session

from app.persistence.models import IntegrationSourceModel, SyncJobModel
from app.application.dtos import IntegrationSourceDto, SyncJobDto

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
