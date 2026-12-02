import pytest
from app.application.services.conversation_service import ConversationService
from app.application.dtos import ConversationFilterParams, PaginationParams

def test_get_conversations(db_session):
    service = ConversationService(db_session)
    filters = ConversationFilterParams()
    pagination = PaginationParams(page_number=1, page_size=10)
    res = service.get_conversations_paged(filters, pagination)
    assert res.total_count >= 2

def test_transcript_masking_behavior(db_session):
    service = ConversationService(db_session)
    conv_id = "c1000000-0000-0000-0000-000000000002"
    emp_id = "u1000000-0000-0000-0000-000000000006" # Rachel Chen
    auditor_id = "u1000000-0000-0000-0000-000000000004" # Elena Rostova

    tr_emp = service.get_transcript(conv_id, emp_id)
    assert "[REDACTED_SSN]" in tr_emp.raw_transcript_json

    tr_auditor = service.get_transcript(conv_id, auditor_id)
    assert "000-12-3456" in tr_auditor.raw_transcript_json
