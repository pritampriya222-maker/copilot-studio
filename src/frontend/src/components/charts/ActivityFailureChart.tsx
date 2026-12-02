'use client';

import React from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts';
import type { NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent';
import { chartTheme } from './chart-theme';

export interface ActivityFailurePoint {
  label: string;
  sessions: number;
  errors: number;
  /** errors / sessions * 100, precomputed by the caller */
  errorRatePct: number;
}

function ChartTooltip({ active, payload, label }: TooltipContentProps<ValueType, NameType>) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as ActivityFailurePoint;
  return (
    <div className="chart-tooltip" role="status">
      <div className="chart-tooltip-title">{label}</div>
      <div className="chart-tooltip-row">
        <span className="chart-tooltip-dot" style={{ background: chartTheme.primary }} />
        Sessions <strong>{p.sessions.toLocaleString()}</strong>
      </div>
      <div className="chart-tooltip-row">
        <span className="chart-tooltip-dot" style={{ background: chartTheme.danger }} />
        Failure rate <strong>{p.errorRatePct.toFixed(1)}%</strong>
        <span className="muted"> ({p.errors} errors)</span>
      </div>
    </div>
  );
}

/**
 * Sessions (area, left axis) and failure rate (line, right axis) on a shared x-axis,
 * so a failure spike can be read against the traffic that caused it.
 */
export function ActivityFailureChart({
  data,
  height = 280,
  breachPct,
}: {
  data: ActivityFailurePoint[];
  height?: number;
  /** Optional failure-rate threshold, drawn as a reference on the right axis domain. */
  breachPct?: number;
}) {
  if (data.length === 0) {
    return <div className="chart-empty" style={{ height }}>No activity recorded in this window.</div>;
  }
  const maxRate = Math.max(...data.map((d) => d.errorRatePct), breachPct ?? 0, 1);

  return (
    <div style={{ height }} role="img" aria-label="Sessions and failure rate over time">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="sessionsFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={chartTheme.primary} stopOpacity={0.2} />
              <stop offset="100%" stopColor={chartTheme.primary} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={chartTheme.grid} vertical={false} />
          <XAxis dataKey="label" tick={chartTheme.tick} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis
            yAxisId="sessions"
            tick={chartTheme.tick}
            tickLine={false}
            axisLine={false}
            width={44}
            tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v))}
          />
          <YAxis
            yAxisId="rate"
            orientation="right"
            domain={[0, Math.ceil(maxRate * 1.2)]}
            tick={chartTheme.tick}
            tickLine={false}
            axisLine={false}
            width={40}
            tickFormatter={(v: number) => `${v}%`}
          />
          <Tooltip content={ChartTooltip} cursor={{ stroke: chartTheme.axis, strokeDasharray: '3 3' }} />
          <Legend
            verticalAlign="top"
            align="right"
            height={28}
            iconType="plainline"
            wrapperStyle={{ fontSize: 12, color: 'var(--color-text-secondary)' }}
          />
          <Area
            yAxisId="sessions"
            name="Sessions"
            dataKey="sessions"
            type="monotone"
            stroke={chartTheme.primary}
            strokeWidth={2}
            fill="url(#sessionsFill)"
            activeDot={{ r: 4 }}
          />
          <Line
            yAxisId="rate"
            name="Failure rate"
            dataKey="errorRatePct"
            type="monotone"
            stroke={chartTheme.danger}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
