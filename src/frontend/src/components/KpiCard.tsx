import React from 'react';
import Link from 'next/link';
import { Sparkline } from './charts/Sparkline';
import type { MetricStatus } from '../lib/metrics';

interface KpiCardProps {
  label: string;
  value: string;
  /** Formatted change vs previous period, e.g. "+4.2%". Omit when no honest comparison exists. */
  delta?: string;
  /** True when an increase is good (sessions); false when an increase is bad (errors, latency). */
  upIsGood?: boolean;
  deltaDirection?: 'up' | 'down' | 'flat';
  status?: MetricStatus;
  statusLabel?: string;
  subtext?: string;
  series?: number[];
  href?: string;
}

const STATUS_VAR: Record<MetricStatus, string> = {
  ok: 'var(--color-success)',
  watch: 'var(--color-warning)',
  breach: 'var(--color-danger)',
  neutral: 'var(--color-primary)',
};

export function KpiCard({
  label,
  value,
  delta,
  upIsGood = true,
  deltaDirection = 'flat',
  status = 'neutral',
  statusLabel,
  subtext,
  series,
  href,
}: KpiCardProps) {
  const good = deltaDirection === 'flat' ? null : (deltaDirection === 'up') === upIsGood;
  const deltaClass = good === null ? '' : good ? 'kpi-delta-good' : 'kpi-delta-bad';
  const arrow = deltaDirection === 'up' ? '▲' : deltaDirection === 'down' ? '▼' : '';

  const body = (
    <>
      <div className="kpi-head">
        <span className="kpi-label">{label}</span>
        {statusLabel && (
          <span className="kpi-status" style={{ color: STATUS_VAR[status] }}>
            <span className="kpi-status-dot" style={{ background: STATUS_VAR[status] }} aria-hidden />
            {statusLabel}
          </span>
        )}
      </div>
      <div className="kpi-value">{value}</div>
      <div className="kpi-meta">
        {delta && (
          <span className={`kpi-delta ${deltaClass}`}>
            <span aria-hidden>{arrow}</span> {delta}
            <span className="visually-hidden">{good === null ? '' : good ? ' (improving)' : ' (worsening)'}</span>
          </span>
        )}
        {subtext && <span className="kpi-sub">{subtext}</span>}
      </div>
      {series && series.length > 1 && (
        <div className="kpi-spark">
          <Sparkline values={series} color={status === 'neutral' ? 'var(--color-primary)' : STATUS_VAR[status]} />
        </div>
      )}
    </>
  );

  return href ? (
    <Link href={href} className="kpi-card kpi-card-link">
      {body}
    </Link>
  ) : (
    <div className="kpi-card">{body}</div>
  );
}
