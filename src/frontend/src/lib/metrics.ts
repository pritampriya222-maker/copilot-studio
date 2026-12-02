import type { TimeSeriesDataPoint } from '../types';

export type MetricStatus = 'ok' | 'watch' | 'breach' | 'neutral';

export interface Delta {
  /** Percent change of the current window vs the previous equal-length window. */
  pct: number;
  current: number;
  previous: number;
}

export interface Threshold {
  /** Value at or above which the metric is "watch". */
  watch: number;
  /** Value at or above which the metric is "breach". */
  breach: number;
}

/** Documented in docs/observability.md (KPI thresholds). */
export const THRESHOLDS = {
  errorRatePct: { watch: 2, breach: 5 } as Threshold,
  p95LatencyMs: { watch: 2000, breach: 3000 } as Threshold,
};

export function statusFor(value: number, t: Threshold): MetricStatus {
  if (value >= t.breach) return 'breach';
  if (value >= t.watch) return 'watch';
  return 'ok';
}

/**
 * Splits `series` into the last `window` points and the `window` points before them,
 * aggregates each with `pick`, and returns the percent change.
 * Returns null when there is not enough history to compare honestly.
 */
export function periodDelta(
  series: TimeSeriesDataPoint[],
  pick: (p: TimeSeriesDataPoint) => number,
  mode: 'sum' | 'mean' = 'sum',
  window = 7
): Delta | null {
  if (series.length < window * 2) return null;
  const agg = (pts: TimeSeriesDataPoint[]) => {
    const total = pts.reduce((a, p) => a + pick(p), 0);
    return mode === 'mean' ? total / pts.length : total;
  };
  const current = agg(series.slice(-window));
  const previous = agg(series.slice(-window * 2, -window));
  if (previous === 0) return null;
  return { pct: ((current - previous) / previous) * 100, current, previous };
}

export function formatDelta(d: Delta | null): string | undefined {
  if (!d) return undefined;
  const sign = d.pct > 0 ? '+' : '';
  return `${sign}${d.pct.toFixed(1)}%`;
}
