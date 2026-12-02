"""Pure metric helpers shared by application services. No I/O, no framework dependencies."""

from datetime import datetime, timezone
from math import ceil
from typing import Iterable, List, Optional, Sequence, Tuple

# Estimated list prices in USD per 1,000 tokens as (prompt, completion).
# These are documented estimates for cost visibility, not billing data.
MODEL_PRICE_PER_1K = {
    "gpt-4o": (0.0025, 0.01),
    "gpt-4o-mini": (0.00015, 0.0006),
}
DEFAULT_PRICE_PER_1K = (0.001, 0.002)

# Dashboard / analytics time ranges. 'all' and 'custom' mean "no cutoff".
RANGE_DAYS = {"1h": 1 / 24, "24h": 1.0, "7d": 7.0, "30d": 30.0, "90d": 90.0}


def as_utc(dt: Optional[datetime]) -> Optional[datetime]:
    """SQLite returns naive datetimes; everything in this system is stored as UTC."""
    if dt is None:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def is_failed(conversation) -> bool:
    return conversation.status == "ErrorTerminated" or conversation.outcome == "Failed"


def failure_rate_pct(conversations: Sequence) -> float:
    if not conversations:
        return 0.0
    failed = sum(1 for c in conversations if is_failed(c))
    return round(failed / len(conversations) * 100, 1)


def mean(values: Iterable[float]) -> float:
    vals = list(values)
    return round(sum(vals) / len(vals), 1) if vals else 0.0


def percentile(values: Iterable[float], pct: float) -> float:
    """Nearest-rank percentile; 0.0 for an empty sample."""
    vals: List[float] = sorted(values)
    if not vals:
        return 0.0
    rank = max(1, ceil(pct / 100 * len(vals)))
    return float(vals[rank - 1])


def estimate_cost_usd(model_name: Optional[str], prompt_tokens: int, completion_tokens: int) -> float:
    prompt_price, completion_price = MODEL_PRICE_PER_1K.get(model_name or "", DEFAULT_PRICE_PER_1K)
    return (prompt_tokens / 1000) * prompt_price + (completion_tokens / 1000) * completion_price


def range_cutoff(time_range: str, now: datetime) -> Optional[datetime]:
    days = RANGE_DAYS.get(time_range)
    if days is None:
        return None
    from datetime import timedelta

    return now - timedelta(days=days)


def share(part: float, whole: float) -> float:
    return round(part / whole * 100, 1) if whole else 0.0


def split_tokens(messages: Iterable) -> Tuple[int, int]:
    prompt = completion = 0
    for m in messages:
        prompt += m.prompt_tokens or 0
        completion += m.completion_tokens or 0
    return prompt, completion
