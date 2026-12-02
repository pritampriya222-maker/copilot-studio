from sqlalchemy import func

from app.persistence.models import AgentModel, ConversationModel

MIN_CONVERSATIONS_PER_AGENT = 3


def test_every_agent_has_minimum_conversations(db_session):
    """Seed data rule: every agent has at least 3 conversations."""
    counts = dict(
        db_session.query(ConversationModel.agent_id, func.count(ConversationModel.id))
        .group_by(ConversationModel.agent_id)
        .all()
    )
    agents = db_session.query(AgentModel).all()
    assert agents, "seed data must contain agents"
    short = {a.display_name: counts.get(a.id, 0) for a in agents if counts.get(a.id, 0) < MIN_CONVERSATIONS_PER_AGENT}
    assert not short, f"agents below {MIN_CONVERSATIONS_PER_AGENT} conversations: {short}"


def test_seeded_conversations_have_messages_and_transcripts(db_session):
    from app.persistence.models import ChatMessageModel, TranscriptModel

    for conv in db_session.query(ConversationModel).all():
        msgs = db_session.query(ChatMessageModel).filter_by(conversation_id=conv.id).count()
        trs = db_session.query(TranscriptModel).filter_by(conversation_id=conv.id).count()
        assert msgs >= 1, f"{conv.external_identifier} has no messages"
        assert trs == 1, f"{conv.external_identifier} should have exactly one transcript"


def test_ecosystem_kpis_are_derived_from_data(db_session):
    from app.application.services.analytics_service import AnalyticsService
    from app.persistence.models import AgentShareModel

    kpis = AnalyticsService(db_session).get_ecosystem_kpis()
    assert kpis["totalAgents"] == db_session.query(AgentModel).filter(AgentModel.is_deleted == False).count()  # noqa: E712
    assert kpis["publishedAgents"] <= kpis["totalAgents"]
    assert kpis["activeSharesCount"] == db_session.query(AgentShareModel).count()
    assert kpis["dataFreshnessLagSeconds"] is not None and kpis["dataFreshnessLagSeconds"] >= 0


def test_agent_summary_counts_come_from_conversations(db_session):
    from app.application.services.agent_service import AgentService
    from app.application.dtos import AgentFilterParams, PaginationParams

    res = AgentService(db_session).get_agents_paged(AgentFilterParams(), PaginationParams(page_number=1, page_size=50))
    assert res.items
    for agent in res.items:
        actual = db_session.query(ConversationModel).filter_by(agent_id=agent.id).count()
        assert agent.total_conversations_count == actual
        assert agent.total_conversations_count >= MIN_CONVERSATIONS_PER_AGENT
