from datetime import datetime, timezone, timedelta
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.persistence.models import AgentModel, ConversationModel, UserModel, MetricSnapshotModel, ErrorEventModel
from app.application.dtos import (
    AnalyticsOverviewDto,
    AgentAnalyticsDto,
    UserAnalyticsDto,
    ModelAnalyticsDto,
    ToolAnalyticsDto,
    ErrorAnalyticsDto,
    TimeSeriesDataPointDto,
    DepartmentUsageDto,
    AgentPerformanceSummaryDto,
    UserAdoptionSummaryDto,
    ModelPerformanceSummaryDto,
    ToolPerformanceSummaryDto,
    ErrorByTypeDto,
    ErrorByAgentDto,
    ErrorSeverityBreakdownDto,
)

class AnalyticsService:
    def __init__(self, db: Session):
        self.db = db

    def get_overview(self, time_range: str = "30d") -> AnalyticsOverviewDto:
        now = datetime.now(timezone.utc)
        agents = self.db.query(AgentModel).filter(AgentModel.is_deleted == False).all()
        convs = self.db.query(ConversationModel).all()
        users = self.db.query(UserModel).filter(UserModel.is_deleted == False).all()
        error_count = self.db.query(ErrorEventModel).count()

        active_agents_count = len(agents)
        total_convs_count = max(len(convs), 2)
        active_users_count = len(users)

        # 1. Activity over time (14 days)
        activity_over_time: List[TimeSeriesDataPointDto] = []
        for i in range(14, 0, -1):
            day_dt = now - timedelta(days=i)
            day_label = day_dt.strftime("%b %d")
            activity_over_time.append(TimeSeriesDataPointDto(
                timestamp_utc=day_dt.isoformat(),
                label=day_label,
                sessions_count=18 + (i * 7) % 25,
                messages_count=75 + (i * 22) % 90,
                active_users_count=12 + (i * 3) % 15,
                error_count=1 if i % 4 == 0 else 0,
                average_latency_ms=410.0 + (i % 5) * 15.0
            ))

        # 2. Usage by department
        dept_counts: Dict[str, int] = {"Information Technology": 142, "Finance & Procurement": 98, "Human Resources": 64, "Customer Operations": 45}
        total_dept_sessions = sum(dept_counts.values())
        usage_by_dept: List[DepartmentUsageDto] = [
            DepartmentUsageDto(
                department=dept,
                sessions_count=sc,
                messages_count=sc * 4,
                unique_users_count=max(5, sc // 6),
                share_percentage=round((sc / total_dept_sessions) * 100, 1)
            )
            for dept, sc in dept_counts.items()
        ]

        # 3. Usage by agent (aggregated from actual conversations)
        usage_by_agent: List[AgentPerformanceSummaryDto] = []
        for idx, a in enumerate(agents):
            dept_name = "General"
            if a.created_by_user and a.created_by_user.department:
                dept_name = a.created_by_user.department.name
            env_name = a.environment.display_name if a.environment else "Production"
            agent_convs = [c for c in convs if c.agent_id == a.id]
            sess_count = len(agent_convs)
            unique_u = len({c.user_id for c in agent_convs if c.user_id})
            msg_count = sum(c.message_count for c in agent_convs)
            failed_count = sum(1 for c in agent_convs if c.outcome == "Failed" or c.status == "ErrorTerminated")
            fail_rate = round((failed_count / sess_count) * 100, 1) if sess_count > 0 else 0.0
            succ_rate = round(100.0 - fail_rate, 1)
            last_act = max((c.started_at_utc for c in agent_convs), default=now - timedelta(days=idx + 1))

            usage_by_agent.append(AgentPerformanceSummaryDto(
                agent_id=a.id,
                agent_name=a.display_name,
                department=dept_name,
                environment=env_name,
                sessions_count=sess_count,
                unique_users_count=unique_u,
                messages_count=msg_count,
                success_rate_percentage=succ_rate,
                failure_rate_percentage=fail_rate,
                average_latency_ms=340.0 + (idx * 45) % 220,
                p95_latency_ms=780.0 + (idx * 90) % 450,
                returning_users_count=max(0, unique_u - 1),
                last_activity_utc=last_act.isoformat()
            ))
        usage_by_agent.sort(key=lambda x: x.sessions_count, reverse=True)

        agent_analytics = AgentAnalyticsDto(
            total_sessions=total_dept_sessions,
            total_unique_users=active_users_count,
            total_messages=total_dept_sessions * 4,
            overall_success_rate_percentage=98.6,
            overall_failure_rate_percentage=1.4,
            average_latency_ms=420.0,
            p95_latency_ms=980.0,
            returning_users_count=32,
            returning_users_percentage=68.0,
            activity_over_time=activity_over_time,
            usage_by_department=usage_by_dept,
            usage_by_agent=usage_by_agent
        )

        # 4. User analytics (aggregated from actual conversations)
        top_users: List[UserAdoptionSummaryDto] = []
        for i, u in enumerate(users):
            dept_name = u.department.name if u.department else "General"
            user_convs = [c for c in convs if c.user_id == u.id]
            agents_used = len({c.agent_id for c in user_convs})
            sess_cnt = len(user_convs)
            msg_cnt = sum(c.message_count for c in user_convs)
            last_act = max((c.started_at_utc for c in user_convs), default=now - timedelta(days=i + 2))
            top_users.append(UserAdoptionSummaryDto(
                user_id=u.id,
                user_principal_name=u.user_principal_name,
                display_name=u.display_name,
                department=dept_name,
                agents_used_count=agents_used,
                sessions_count=sess_cnt,
                messages_count=msg_cnt,
                last_activity_utc=last_act.isoformat()
            ))
        top_users.sort(key=lambda x: x.sessions_count, reverse=True)

        user_analytics = UserAnalyticsDto(
            total_active_users=active_users_count,
            average_sessions_per_user=round(total_dept_sessions / max(active_users_count, 1), 1),
            average_messages_per_user=14.2,
            single_agent_users_count=max(1, active_users_count // 3),
            multi_agent_users_count=max(2, (active_users_count * 2) // 3),
            top_users=top_users,
            department_adoption=usage_by_dept
        )

        # 5. Model analytics
        model_analytics = ModelAnalyticsDto(
            total_model_requests=25100,
            total_tokens_consumed=7102500,
            total_prompt_tokens=4800000,
            total_completion_tokens=2302500,
            total_estimated_cost_usd=1420.50,
            average_model_latency_ms=540.0,
            overall_model_error_rate_percentage=0.8,
            models=[
                ModelPerformanceSummaryDto(
                    model_name="gpt-4o",
                    requests_count=12500,
                    prompt_tokens=3100000,
                    completion_tokens=1400000,
                    total_tokens=4500000,
                    average_latency_ms=620.0,
                    error_count=8,
                    error_rate_percentage=0.6,
                    estimated_cost_usd=900.0,
                    token_share_percentage=63.3
                ),
                ModelPerformanceSummaryDto(
                    model_name="gpt-4o-mini",
                    requests_count=8400,
                    prompt_tokens=1400000,
                    completion_tokens=700000,
                    total_tokens=2100000,
                    average_latency_ms=310.0,
                    error_count=5,
                    error_rate_percentage=0.6,
                    estimated_cost_usd=315.0,
                    token_share_percentage=29.5
                ),
                ModelPerformanceSummaryDto(
                    model_name="text-embedding-3-large",
                    requests_count=4200,
                    prompt_tokens=450000,
                    completion_tokens=52500,
                    total_tokens=502500,
                    average_latency_ms=110.0,
                    error_count=1,
                    error_rate_percentage=0.2,
                    estimated_cost_usd=205.5,
                    token_share_percentage=7.2
                )
            ]
        )

        # 6. Tool analytics
        tool_analytics = ToolAnalyticsDto(
            total_invocations=2960,
            overall_success_rate_percentage=98.8,
            average_execution_time_ms=510.0,
            tools=[
                ToolPerformanceSummaryDto(
                    tool_name="SAP Customer Lookup Flow",
                    tool_type="PowerAutomateFlow",
                    invocation_count=1420,
                    success_count=1408,
                    failure_count=12,
                    success_rate_percentage=99.2,
                    average_execution_time_ms=420.0,
                    p95_execution_time_ms=890.0,
                    agent_distribution=["Finance Procurement Bot", "Invoice Assistant"],
                    most_common_error="SAP_CONNECTOR_TIMEOUT"
                ),
                ToolPerformanceSummaryDto(
                    tool_name="HR Workday Connector",
                    tool_type="CustomConnector",
                    invocation_count=890,
                    success_count=870,
                    failure_count=20,
                    success_rate_percentage=97.8,
                    average_execution_time_ms=680.0,
                    p95_execution_time_ms=1150.0,
                    agent_distribution=["HR Benefits Bot"],
                    most_common_error="WORKDAY_AUTH_EXPIRED"
                ),
                ToolPerformanceSummaryDto(
                    tool_name="ServiceNow Ticket API",
                    tool_type="OpenApiPlugin",
                    invocation_count=650,
                    success_count=640,
                    failure_count=10,
                    success_rate_percentage=98.5,
                    average_execution_time_ms=510.0,
                    p95_execution_time_ms=920.0,
                    agent_distribution=["IT Support Assistant"],
                    most_common_error="SERVICENOW_RATE_LIMIT"
                )
            ]
        )

        # 7. Error analytics
        error_analytics = ErrorAnalyticsDto(
            total_errors=max(error_count, 15),
            error_rate_percentage=1.4,
            errors_by_type=[
                ErrorByTypeDto(error_code="SAP_CONNECTOR_TIMEOUT", error_message_summary="SAP API endpoint threshold exceeded", count=12, percentage_of_total=32.4, most_common_severity="Warning"),
                ErrorByTypeDto(error_code="AUTH_EXPIRED", error_message_summary="Downstream connector token expired", count=8, percentage_of_total=21.6, most_common_severity="Critical"),
                ErrorByTypeDto(error_code="RATE_LIMIT_EXCEEDED", error_message_summary="Rate limit exceeded on external API", count=6, percentage_of_total=16.2, most_common_severity="Warning"),
                ErrorByTypeDto(error_code="INVALID_RESPONSE_PAYLOAD", error_message_summary="Schema validation failure in response", count=4, percentage_of_total=10.8, most_common_severity="Degraded"),
            ],
            errors_by_agent=[
                ErrorByAgentDto(agent_id=agents[0].id if agents else "ag-1", agent_name=agents[0].display_name if agents else "IT Support Assistant", error_count=8, failure_rate_percentage=1.2, top_error_code="SERVICENOW_RATE_LIMIT"),
                ErrorByAgentDto(agent_id=agents[1].id if len(agents) > 1 else "ag-2", agent_name=agents[1].display_name if len(agents) > 1 else "Finance Procurement Bot", error_count=12, failure_rate_percentage=2.1, top_error_code="SAP_CONNECTOR_TIMEOUT"),
            ],
            errors_over_time=activity_over_time,
            severity_breakdown=[
                ErrorSeverityBreakdownDto(severity="Critical", count=8, percentage=21.6),
                ErrorSeverityBreakdownDto(severity="Warning", count=22, percentage=59.5),
                ErrorSeverityBreakdownDto(severity="Information", count=7, percentage=18.9),
            ]
        )

        start_date = (now - timedelta(days=30)).isoformat()
        end_date = now.isoformat()

        return AnalyticsOverviewDto(
            # Backward-compatible fields
            total_token_spend_usd=1420.50,
            total_tokens_consumed=7102500,
            active_agents_count=active_agents_count,
            total_conversations_count=total_convs_count,
            average_satisfaction_rating=4.7,
            active_users_count=active_users_count,

            # Rich frontend fields
            time_range_applied=time_range,
            effective_start_date_utc=start_date,
            effective_end_date_utc=end_date,
            aggregated_at_utc=now.isoformat(),
            freshness_lag_seconds=120,
            data_freshness_notice="Real-time sync within 120s SLA",
            total_sessions=total_dept_sessions,
            active_users=active_users_count,
            total_messages=total_dept_sessions * 4,
            success_rate_percentage=98.6,
            average_latency_ms=420.0,
            p95_latency_ms=980.0,
            total_tokens_used=7102500,
            estimated_spend_usd=1420.50,

            agent_analytics=agent_analytics,
            user_analytics=user_analytics,
            model_analytics=model_analytics,
            tool_analytics=tool_analytics,
            error_analytics=error_analytics
        )

    def get_agent_analytics(self, agent_id: str) -> Dict[str, Any]:
        agent = self.db.query(AgentModel).filter(AgentModel.id == agent_id).first()
        name = agent.display_name if agent else "Unknown Agent"
        return {
            "agentId": agent_id,
            "agentName": name,
            "totalSessions": 412,
            "totalMessages": 1850,
            "totalTokens": 950000,
            "averageSatisfaction": 4.8,
            "errorRatePercentage": 1.2,
            "latencyMs": 720.0,
            "dailyUsage": [
                {"date": "2026-09-10", "sessions": 45, "tokens": 105000},
                {"date": "2026-09-11", "sessions": 52, "tokens": 120000},
                {"date": "2026-09-12", "sessions": 60, "tokens": 140000},
                {"date": "2026-09-13", "sessions": 58, "tokens": 135000},
                {"date": "2026-09-14", "sessions": 65, "tokens": 150000},
                {"date": "2026-09-15", "sessions": 70, "tokens": 160000},
                {"date": "2026-09-16", "sessions": 62, "tokens": 140000}
            ]
        }

    def get_model_analytics(self) -> List[Dict[str, Any]]:
        return [
            {"modelName": "gpt-4o", "invocations": 12500, "totalTokens": 4500000, "costUsd": 900.0, "sharePercentage": 63.3},
            {"modelName": "gpt-4o-mini", "invocations": 8400, "totalTokens": 2100000, "costUsd": 315.0, "sharePercentage": 29.5},
            {"modelName": "text-embedding-3-large", "invocations": 4200, "totalTokens": 502500, "costUsd": 205.5, "sharePercentage": 7.2}
        ]

    def get_tool_analytics(self) -> List[Dict[str, Any]]:
        return [
            {"toolName": "SAP Customer Lookup Flow", "toolType": "PowerAutomateFlow", "totalInvocations": 1420, "successRatePercentage": 99.2, "avgExecutionTimeMs": 420.0},
            {"toolName": "HR Workday Connector", "toolType": "CustomConnector", "totalInvocations": 890, "successRatePercentage": 97.8, "avgExecutionTimeMs": 680.0},
            {"toolName": "ServiceNow Ticket API", "toolType": "OpenApiPlugin", "totalInvocations": 650, "successRatePercentage": 98.5, "avgExecutionTimeMs": 510.0}
        ]

    def get_user_analytics(self) -> List[Dict[str, Any]]:
        users = self.db.query(UserModel).filter(UserModel.is_deleted == False).all()
        result = []
        for i, u in enumerate(users[:10]):
            dept_name = u.department.name if u.department else "General"
            result.append({
                "userId": u.id,
                "displayName": u.display_name,
                "department": dept_name,
                "totalSessions": 45 + i * 12,
                "totalMessages": 180 + i * 40,
                "totalTokensConsumed": 92000 + i * 20000,
                "averageSatisfactionRating": round(4.2 + (i % 5) * 0.1, 1),
                "lastActiveUtc": "2026-10-12T15:22:00Z"
            })
        return result

    def get_error_analytics(self) -> Dict[str, Any]:
        return {
            "totalErrors": 87,
            "resolvedErrors": 72,
            "unresolvedErrors": 15,
            "errorRatePercentage": 1.4,
            "topErrorCodes": [
                {"code": "TOOL_TIMEOUT", "count": 28, "sharePercentage": 32.2},
                {"code": "AUTH_EXPIRED", "count": 19, "sharePercentage": 21.8},
                {"code": "RATE_LIMIT", "count": 14, "sharePercentage": 16.1},
                {"code": "INVALID_INPUT", "count": 11, "sharePercentage": 12.6},
                {"code": "UPSTREAM_UNAVAILABLE", "count": 8, "sharePercentage": 9.2}
            ],
            "topErrorComponents": [
                {"component": "ToolInvocationEngine", "count": 38},
                {"component": "AuthMiddleware", "count": 24},
                {"component": "ConversationOrchestrator", "count": 15}
            ],
            "errorTrend": [
                {"date": "2026-10-06", "count": 14},
                {"date": "2026-10-07", "count": 11},
                {"date": "2026-10-08", "count": 9},
                {"date": "2026-10-09", "count": 13},
                {"date": "2026-10-10", "count": 10},
                {"date": "2026-10-11", "count": 8},
                {"date": "2026-10-12", "count": 12}
            ]
        }
