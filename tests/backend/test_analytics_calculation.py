import pytest
from app.application.services.analytics_service import AnalyticsService

def test_analytics_overview(db_session):
    service = AnalyticsService(db_session)
    overview = service.get_overview()
    assert overview.active_agents_count >= 4
    assert overview.total_conversations_count >= 2

def test_model_analytics(db_session):
    service = AnalyticsService(db_session)
    models = service.get_model_analytics()
    assert len(models) >= 2
    assert any(m["modelName"] == "gpt-4o" for m in models)
    assert abs(sum(m["sharePercentage"] for m in models) - 100.0) < 0.5


def test_overview_figures_are_internally_consistent(db_session):
    from app.persistence.models import ConversationModel
    from app.application.metrics import failure_rate_pct

    ov = AnalyticsService(db_session).get_overview("all")
    convs = db_session.query(ConversationModel).all()
    agents = ov.agent_analytics

    assert ov.total_conversations_count == len(convs) == agents.total_sessions
    assert agents.overall_failure_rate_percentage == failure_rate_pct(convs)
    assert round(agents.overall_success_rate_percentage + agents.overall_failure_rate_percentage, 1) == 100.0
    # Per-agent and per-department sessions add up to the fleet total.
    assert sum(a.sessions_count for a in agents.usage_by_agent) == len(convs)
    assert sum(d.sessions_count for d in agents.usage_by_department) == len(convs)
    # Tokens and spend come from the models breakdown.
    assert ov.total_tokens_used == sum(m.total_tokens for m in ov.model_analytics.models)
    assert abs(ov.estimated_spend_usd - sum(m.estimated_cost_usd for m in ov.model_analytics.models)) < 0.001
    assert 0 < agents.p95_latency_ms and agents.average_latency_ms <= agents.p95_latency_ms


def test_activity_series_matches_conversations(db_session):
    ov = AnalyticsService(db_session).get_overview("30d")
    series = ov.agent_analytics.activity_over_time
    assert len(series) >= 14
    assert sum(p.sessions_count for p in series) == ov.total_sessions
    assert sum(p.error_count for p in series) == round(
        ov.agent_analytics.overall_failure_rate_percentage / 100 * ov.total_sessions
    ) or abs(sum(p.error_count for p in series) - ov.agent_analytics.overall_failure_rate_percentage / 100 * ov.total_sessions) < 1


def test_time_range_narrows_the_window(db_session):
    service = AnalyticsService(db_session)
    assert service.get_overview("24h").total_sessions <= service.get_overview("7d").total_sessions <= service.get_overview("all").total_sessions


def test_kpis_use_24h_window_and_real_failure_rate(db_session):
    service = AnalyticsService(db_session)
    kpis = service.get_ecosystem_kpis()
    day = service.get_overview("24h")
    assert kpis["activeSessions24h"] == day.total_sessions
    assert kpis["errorRatePercentage"] == day.agent_analytics.overall_failure_rate_percentage
    assert kpis["p95LatencyMs"] == day.p95_latency_ms
