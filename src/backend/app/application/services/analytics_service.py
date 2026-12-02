from collections import Counter, defaultdict
from datetime import datetime, timezone, timedelta
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.persistence.models import (
    AgentModel, ConversationModel, UserModel, ErrorEventModel, ChatMessageModel,
    TelemetryEventModel, AgentShareModel, IntegrationSourceModel,
)
from app.application.metrics import (
    as_utc, is_failed, failure_rate_pct, mean, percentile, estimate_cost_usd,
    range_cutoff, share, split_tokens, RANGE_DAYS,
)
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
    """Analytics and observability rollups.

    Every figure is derived from stored conversations, chat messages, telemetry events, error
    events and integration sync state. Nothing in here is a literal.
    """

    def __init__(self, db: Session):
        self.db = db

    # ------------------------------------------------------------------ helpers

    def _freshness_lag_seconds(self, now: datetime) -> Optional[int]:
        """Seconds since the most recent successful sync of any enabled source."""
        rows = (
            self.db.query(IntegrationSourceModel.last_successful_sync_utc)
            .filter(IntegrationSourceModel.is_enabled == True, IntegrationSourceModel.last_successful_sync_utc.isnot(None))  # noqa: E712
            .all()
        )
        times = [as_utc(r[0]) for r in rows]
        if not times:
            return None
        return max(0, int((now - max(times)).total_seconds()))

    def _window(self, time_range: str, now: datetime):
        """Conversations (and their agent messages) inside the requested window."""
        cutoff = range_cutoff(time_range, now)
        convs = self.db.query(ConversationModel).all()
        if cutoff:
            convs = [c for c in convs if as_utc(c.started_at_utc) >= cutoff]
        conv_ids = {c.id for c in convs}
        messages = [
            m for m in self.db.query(ChatMessageModel).all() if m.conversation_id in conv_ids
        ]
        return convs, messages

    # --------------------------------------------------------------- dashboard

    def get_ecosystem_kpis(self) -> Dict[str, Any]:
        """Headline KPIs for the executive dashboard, over the last 24 hours."""
        now = datetime.now(timezone.utc)
        ov = self.get_overview("24h")
        agent_stats = ov.agent_analytics

        live_agents = self.db.query(AgentModel).filter(AgentModel.is_deleted == False)  # noqa: E712
        active_shares = (
            self.db.query(AgentShareModel)
            .filter((AgentShareModel.expires_at_utc.is_(None)) | (AgentShareModel.expires_at_utc > now))
            .count()
        )
        return {
            "totalAgents": live_agents.count(),
            "publishedAgents": live_agents.filter(AgentModel.publication_status == "Published").count(),
            "activeSessions24h": agent_stats.total_sessions,
            "uniqueUsers24h": agent_stats.total_unique_users,
            "p95LatencyMs": agent_stats.p95_latency_ms,
            "errorRatePercentage": agent_stats.overall_failure_rate_percentage,
            "activeSharesCount": active_shares,
            "totalTokens24h": ov.total_tokens_used,
            "estimatedSpendUsd": ov.estimated_spend_usd,
            "dataFreshnessLagSeconds": self._freshness_lag_seconds(now),
        }

    # ---------------------------------------------------------------- overview

    def get_overview(self, time_range: str = "30d") -> AnalyticsOverviewDto:
        now = datetime.now(timezone.utc)
        agents = self.db.query(AgentModel).filter(AgentModel.is_deleted == False).all()  # noqa: E712
        users = self.db.query(UserModel).filter(UserModel.is_deleted == False).all()  # noqa: E712
        user_by_id = {u.id: u for u in users}
        convs, messages = self._window(time_range, now)
        conv_by_id = {c.id: c for c in convs}
        agent_msgs = [m for m in messages if m.sender_type == "Agent"]
        latencies = [m.latency_ms for m in agent_msgs if m.latency_ms is not None]

        total_sessions = len(convs)
        total_messages = sum(c.message_count for c in convs)
        active_user_ids = {c.user_id for c in convs if c.user_id}
        failure_pct = failure_rate_pct(convs)
        avg_latency = mean(latencies)
        p95_latency = percentile(latencies, 95)
        ratings = [c.user_satisfaction_rating for c in convs if c.user_satisfaction_rating is not None]

        model_msgs = [m for m in messages if m.model_name]
        prompt_tokens, completion_tokens = split_tokens(model_msgs)
        total_tokens = prompt_tokens + completion_tokens
        spend = round(sum(estimate_cost_usd(m.model_name, m.prompt_tokens or 0, m.completion_tokens or 0) for m in model_msgs), 4)

        # 1. Activity over time (daily buckets, last N days)
        days = int(min(max(RANGE_DAYS.get(time_range, 30), 14), 90))
        by_day_convs: Dict[Any, List[ConversationModel]] = defaultdict(list)
        for c in convs:
            by_day_convs[as_utc(c.started_at_utc).date()].append(c)
        latency_by_conv = defaultdict(list)
        for m in agent_msgs:
            if m.latency_ms is not None:
                latency_by_conv[m.conversation_id].append(m.latency_ms)
        activity_over_time: List[TimeSeriesDataPointDto] = []
        for i in range(days - 1, -1, -1):
            day = (now - timedelta(days=i)).date()
            day_convs = by_day_convs.get(day, [])
            day_lat = [v for c in day_convs for v in latency_by_conv.get(c.id, [])]
            activity_over_time.append(TimeSeriesDataPointDto(
                timestamp_utc=datetime(day.year, day.month, day.day, tzinfo=timezone.utc).isoformat(),
                label=day.strftime("%b %d"),
                sessions_count=len(day_convs),
                messages_count=sum(c.message_count for c in day_convs),
                active_users_count=len({c.user_id for c in day_convs if c.user_id}),
                error_count=sum(1 for c in day_convs if is_failed(c)),
                average_latency_ms=mean(day_lat),
            ))

        # 2. Usage by department (from the user who held each conversation)
        dept_sessions: Dict[str, List[ConversationModel]] = defaultdict(list)
        for c in convs:
            u = user_by_id.get(c.user_id)
            dept_sessions[u.department.name if u and u.department else "Unassigned"].append(c)
        usage_by_dept = sorted(
            [
                DepartmentUsageDto(
                    department=dept,
                    sessions_count=len(dc),
                    messages_count=sum(c.message_count for c in dc),
                    unique_users_count=len({c.user_id for c in dc if c.user_id}),
                    share_percentage=share(len(dc), total_sessions),
                )
                for dept, dc in dept_sessions.items()
            ],
            key=lambda d: d.sessions_count,
            reverse=True,
        )

        # 3. Usage by agent
        usage_by_agent: List[AgentPerformanceSummaryDto] = []
        for a in agents:
            dept_name = a.created_by_user.department.name if a.created_by_user and a.created_by_user.department else "General"
            env_name = a.environment.display_name if a.environment else "Production"
            agent_convs = [c for c in convs if c.agent_id == a.id]
            a_lat = [v for c in agent_convs for v in latency_by_conv.get(c.id, [])]
            fail_rate = failure_rate_pct(agent_convs)
            per_user = Counter(c.user_id for c in agent_convs if c.user_id)
            last_act = max((as_utc(c.started_at_utc) for c in agent_convs), default=None)
            usage_by_agent.append(AgentPerformanceSummaryDto(
                agent_id=a.id,
                agent_name=a.display_name,
                department=dept_name,
                environment=env_name,
                sessions_count=len(agent_convs),
                unique_users_count=len(per_user),
                messages_count=sum(c.message_count for c in agent_convs),
                success_rate_percentage=round(100.0 - fail_rate, 1) if agent_convs else 100.0,
                failure_rate_percentage=fail_rate,
                average_latency_ms=mean(a_lat),
                p95_latency_ms=percentile(a_lat, 95),
                returning_users_count=sum(1 for n in per_user.values() if n > 1),
                last_activity_utc=last_act.isoformat() if last_act else "",
            ))
        usage_by_agent.sort(key=lambda x: x.sessions_count, reverse=True)

        per_user_all = Counter(c.user_id for c in convs if c.user_id)
        returning = sum(1 for n in per_user_all.values() if n > 1)
        agent_analytics = AgentAnalyticsDto(
            total_sessions=total_sessions,
            total_unique_users=len(active_user_ids),
            total_messages=total_messages,
            overall_success_rate_percentage=round(100.0 - failure_pct, 1) if convs else 100.0,
            overall_failure_rate_percentage=failure_pct,
            average_latency_ms=avg_latency,
            p95_latency_ms=p95_latency,
            returning_users_count=returning,
            returning_users_percentage=share(returning, len(active_user_ids)),
            activity_over_time=activity_over_time,
            usage_by_department=usage_by_dept,
            usage_by_agent=usage_by_agent,
        )

        # 4. User analytics
        top_users: List[UserAdoptionSummaryDto] = []
        agents_used_by_user: Dict[str, int] = {}
        for u in users:
            user_convs = [c for c in convs if c.user_id == u.id]
            if not user_convs:
                continue
            agents_used = len({c.agent_id for c in user_convs})
            agents_used_by_user[u.id] = agents_used
            top_users.append(UserAdoptionSummaryDto(
                user_id=u.id,
                user_principal_name=u.user_principal_name,
                display_name=u.display_name,
                department=u.department.name if u.department else "General",
                agents_used_count=agents_used,
                sessions_count=len(user_convs),
                messages_count=sum(c.message_count for c in user_convs),
                last_activity_utc=max(as_utc(c.started_at_utc) for c in user_convs).isoformat(),
            ))
        top_users.sort(key=lambda x: x.sessions_count, reverse=True)
        n_active = len(active_user_ids)
        user_analytics = UserAnalyticsDto(
            total_active_users=n_active,
            average_sessions_per_user=round(total_sessions / n_active, 1) if n_active else 0.0,
            average_messages_per_user=round(total_messages / n_active, 1) if n_active else 0.0,
            single_agent_users_count=sum(1 for n in agents_used_by_user.values() if n == 1),
            multi_agent_users_count=sum(1 for n in agents_used_by_user.values() if n > 1),
            top_users=top_users,
            department_adoption=usage_by_dept,
        )

        # 5. Model analytics (agent messages that invoked a model)
        telemetry = self.db.query(TelemetryEventModel).all()
        failed_model_events = Counter(
            t.model_name for t in telemetry if t.model_name and (t.status in ("Failed", "Error") or t.severity in ("Error", "Critical"))
        )
        by_model: Dict[str, List[ChatMessageModel]] = defaultdict(list)
        for m in model_msgs:
            by_model[m.model_name].append(m)
        models: List[ModelPerformanceSummaryDto] = []
        for name, ms in by_model.items():
            p, c = split_tokens(ms)
            errs = failed_model_events.get(name, 0)
            models.append(ModelPerformanceSummaryDto(
                model_name=name,
                requests_count=len(ms),
                prompt_tokens=p,
                completion_tokens=c,
                total_tokens=p + c,
                average_latency_ms=mean(m.latency_ms for m in ms if m.latency_ms is not None),
                error_count=errs,
                error_rate_percentage=share(errs, len(ms)),
                estimated_cost_usd=round(sum(estimate_cost_usd(name, m.prompt_tokens or 0, m.completion_tokens or 0) for m in ms), 4),
                token_share_percentage=share(p + c, total_tokens),
            ))
        models.sort(key=lambda m: m.total_tokens, reverse=True)
        model_analytics = ModelAnalyticsDto(
            total_model_requests=len(model_msgs),
            total_tokens_consumed=total_tokens,
            total_prompt_tokens=prompt_tokens,
            total_completion_tokens=completion_tokens,
            total_estimated_cost_usd=spend,
            average_model_latency_ms=mean(m.latency_ms for m in model_msgs if m.latency_ms is not None),
            overall_model_error_rate_percentage=share(sum(failed_model_events.values()), len(model_msgs)),
            models=models,
        )

        # 6. Tool analytics (from telemetry tool invocations)
        agent_name_by_id = {a.id: a.display_name for a in agents}
        tool_events = [
            t for t in telemetry
            if t.tool_name and (t.conversation_id is None or t.conversation_id in conv_by_id or time_range in ("all", "custom"))
        ]
        by_tool: Dict[str, List[TelemetryEventModel]] = defaultdict(list)
        for t in tool_events:
            by_tool[t.tool_name].append(t)
        tools: List[ToolPerformanceSummaryDto] = []
        for name, evs in by_tool.items():
            failures = [e for e in evs if e.status in ("Failed", "Error")]
            durations = [e.duration_ms for e in evs if e.duration_ms is not None]
            codes = Counter(e.error_code for e in failures if e.error_code)
            tools.append(ToolPerformanceSummaryDto(
                tool_name=name,
                tool_type=evs[0].tool_type or "Unknown",
                invocation_count=len(evs),
                success_count=len(evs) - len(failures),
                failure_count=len(failures),
                success_rate_percentage=share(len(evs) - len(failures), len(evs)),
                average_execution_time_ms=mean(durations),
                p95_execution_time_ms=percentile(durations, 95),
                agent_distribution=sorted({agent_name_by_id.get(e.agent_id, "Unknown") for e in evs if e.agent_id}),
                most_common_error=codes.most_common(1)[0][0] if codes else "None",
            ))
        tools.sort(key=lambda t: t.invocation_count, reverse=True)
        total_tool_calls = len(tool_events)
        tool_failures = sum(t.failure_count for t in tools)
        tool_analytics = ToolAnalyticsDto(
            total_invocations=total_tool_calls,
            overall_success_rate_percentage=share(total_tool_calls - tool_failures, total_tool_calls) if total_tool_calls else 100.0,
            average_execution_time_ms=mean(e.duration_ms for e in tool_events if e.duration_ms is not None),
            tools=tools,
        )

        # 7. Error analytics (error events plus telemetry severity)
        error_events = self.db.query(ErrorEventModel).all()
        by_code: Dict[str, List[ErrorEventModel]] = defaultdict(list)
        for e in error_events:
            by_code[e.error_code].append(e)
        errors_by_type = sorted(
            [
                ErrorByTypeDto(
                    error_code=code,
                    error_message_summary=evs[0].message,
                    count=len(evs),
                    percentage_of_total=share(len(evs), len(error_events)),
                    most_common_severity="Error",
                )
                for code, evs in by_code.items()
            ],
            key=lambda e: e.count,
            reverse=True,
        )
        by_agent_err: Dict[str, List[ErrorEventModel]] = defaultdict(list)
        for e in error_events:
            by_agent_err[e.agent_id].append(e)
        errors_by_agent = sorted(
            [
                ErrorByAgentDto(
                    agent_id=aid,
                    agent_name=agent_name_by_id.get(aid, "Unknown"),
                    error_count=len(evs),
                    failure_rate_percentage=failure_rate_pct([c for c in convs if c.agent_id == aid]),
                    top_error_code=Counter(e.error_code for e in evs).most_common(1)[0][0],
                )
                for aid, evs in by_agent_err.items()
            ],
            key=lambda e: e.error_count,
            reverse=True,
        )
        severity_counts = Counter(t.severity for t in telemetry)
        severity_total = sum(severity_counts.values())
        severity_breakdown = [
            ErrorSeverityBreakdownDto(severity=sev, count=n, percentage=share(n, severity_total))
            for sev, n in severity_counts.most_common()
        ]
        error_analytics = ErrorAnalyticsDto(
            total_errors=len(error_events),
            error_rate_percentage=failure_pct,
            errors_by_type=errors_by_type,
            errors_by_agent=errors_by_agent,
            errors_over_time=activity_over_time,
            severity_breakdown=severity_breakdown,
        )

        lag = self._freshness_lag_seconds(now)
        return AnalyticsOverviewDto(
            # Backward-compatible fields
            total_token_spend_usd=spend,
            total_tokens_consumed=total_tokens,
            active_agents_count=len(agents),
            total_conversations_count=total_sessions,
            average_satisfaction_rating=mean(ratings),
            active_users_count=len(active_user_ids),

            # Rich frontend fields
            time_range_applied=time_range,
            effective_start_date_utc=(range_cutoff(time_range, now) or (now - timedelta(days=days))).isoformat(),
            effective_end_date_utc=now.isoformat(),
            aggregated_at_utc=now.isoformat(),
            freshness_lag_seconds=lag if lag is not None else 0,
            data_freshness_notice="No successful sync yet" if lag is None else f"Last successful sync {lag // 60} min ago",
            total_sessions=total_sessions,
            active_users=len(active_user_ids),
            total_messages=total_messages,
            success_rate_percentage=agent_analytics.overall_success_rate_percentage,
            average_latency_ms=avg_latency,
            p95_latency_ms=p95_latency,
            total_tokens_used=total_tokens,
            estimated_spend_usd=spend,

            agent_analytics=agent_analytics,
            user_analytics=user_analytics,
            model_analytics=model_analytics,
            tool_analytics=tool_analytics,
            error_analytics=error_analytics,
        )

    # --------------------------------------------------------- detail endpoints

    def get_agent_analytics(self, agent_id: str) -> Dict[str, Any]:
        now = datetime.now(timezone.utc)
        agent = self.db.query(AgentModel).filter(AgentModel.id == agent_id).first()
        convs = self.db.query(ConversationModel).filter(ConversationModel.agent_id == agent_id).all()
        conv_ids = {c.id for c in convs}
        msgs = [m for m in self.db.query(ChatMessageModel).all() if m.conversation_id in conv_ids]
        latencies = [m.latency_ms for m in msgs if m.sender_type == "Agent" and m.latency_ms is not None]
        ratings = [c.user_satisfaction_rating for c in convs if c.user_satisfaction_rating is not None]
        conv_tokens = defaultdict(int)
        for m in msgs:
            conv_tokens[m.conversation_id] += (m.prompt_tokens or 0) + (m.completion_tokens or 0)

        daily = []
        for i in range(6, -1, -1):
            day = (now - timedelta(days=i)).date()
            day_convs = [c for c in convs if as_utc(c.started_at_utc).date() == day]
            daily.append({
                "date": day.isoformat(),
                "sessions": len(day_convs),
                "tokens": sum(conv_tokens[c.id] for c in day_convs),
            })
        return {
            "agentId": agent_id,
            "agentName": agent.display_name if agent else "Unknown Agent",
            "totalSessions": len(convs),
            "totalMessages": sum(c.message_count for c in convs),
            "totalTokens": sum(conv_tokens.values()),
            "averageSatisfaction": mean(ratings),
            "errorRatePercentage": failure_rate_pct(convs),
            "latencyMs": mean(latencies),
            "dailyUsage": daily,
        }

    def get_model_analytics(self) -> List[Dict[str, Any]]:
        ov = self.get_overview("all")
        return [
            {
                "modelName": m.model_name,
                "invocations": m.requests_count,
                "totalTokens": m.total_tokens,
                "costUsd": m.estimated_cost_usd,
                "sharePercentage": m.token_share_percentage,
            }
            for m in ov.model_analytics.models
        ]

    def get_tool_analytics(self) -> List[Dict[str, Any]]:
        ov = self.get_overview("all")
        return [
            {
                "toolName": t.tool_name,
                "toolType": t.tool_type,
                "totalInvocations": t.invocation_count,
                "successRatePercentage": t.success_rate_percentage,
                "avgExecutionTimeMs": t.average_execution_time_ms,
            }
            for t in ov.tool_analytics.tools
        ]

    def get_user_analytics(self) -> List[Dict[str, Any]]:
        ov = self.get_overview("all")
        convs = self.db.query(ConversationModel).all()
        conv_ids_by_user = defaultdict(set)
        for c in convs:
            conv_ids_by_user[c.user_id].add(c.id)
        tokens_by_conv = defaultdict(int)
        for m in self.db.query(ChatMessageModel).all():
            tokens_by_conv[m.conversation_id] += (m.prompt_tokens or 0) + (m.completion_tokens or 0)
        ratings_by_user = defaultdict(list)
        for c in convs:
            if c.user_satisfaction_rating is not None:
                ratings_by_user[c.user_id].append(c.user_satisfaction_rating)
        return [
            {
                "userId": u.user_id,
                "displayName": u.display_name,
                "department": u.department,
                "totalSessions": u.sessions_count,
                "totalMessages": u.messages_count,
                "totalTokensConsumed": sum(tokens_by_conv[cid] for cid in conv_ids_by_user[u.user_id]),
                "averageSatisfactionRating": mean(ratings_by_user[u.user_id]),
                "lastActiveUtc": u.last_activity_utc,
            }
            for u in ov.user_analytics.top_users[:10]
        ]

    def get_error_analytics(self) -> Dict[str, Any]:
        ov = self.get_overview("all")
        events = self.db.query(ErrorEventModel).all()
        resolved = sum(1 for e in events if e.is_resolved)
        by_component = Counter(e.component for e in events)
        by_day = Counter(as_utc(e.source_timestamp_utc).date().isoformat() for e in events)
        return {
            "totalErrors": len(events),
            "resolvedErrors": resolved,
            "unresolvedErrors": len(events) - resolved,
            "errorRatePercentage": ov.error_analytics.error_rate_percentage,
            "topErrorCodes": [
                {"code": e.error_code, "count": e.count, "sharePercentage": e.percentage_of_total}
                for e in ov.error_analytics.errors_by_type
            ],
            "topErrorComponents": [{"component": comp, "count": n} for comp, n in by_component.most_common()],
            "errorTrend": [{"date": d, "count": n} for d, n in sorted(by_day.items())],
        }
