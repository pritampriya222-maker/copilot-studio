const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** 1420.5 -> "$1,420.50" */
export function formatUsd(value: number | null | undefined): string {
  return usd.format(value ?? 0);
}

/** 184 -> "3 min ago", 45 -> "45s ago", 7300 -> "2 h ago", null -> "not yet synced" */
export function formatLag(seconds: number | null | undefined): string {
  if (seconds == null) return 'not yet synced';
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`;
  return `${Math.round(seconds / 3600)} h ago`;
}

/** 950 -> "950", 8250 -> "8.3k", 7100000 -> "7.1M" */
export function formatTokens(n: number | null | undefined): string {
  const v = n ?? 0;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}k`;
  return String(v);
}

/** 840 -> "840 ms", 21444.4 -> "21.4 s", null -> "·" */
export function formatMs(ms: number | null | undefined): string {
  if (ms == null) return '·';
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`;
}
