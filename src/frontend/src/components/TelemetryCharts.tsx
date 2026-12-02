'use client';

/**
 * Shared chart primitives used across pages. Built on Recharts with the shared chart theme.
 * Props are kept stable so pages upgrade without code changes; new work should prefer
 * `components/charts/*` for richer, purpose-built charts.
 */

import React, { useId } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts';
import type { NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent';
import { chartTheme } from './charts/chart-theme';

export interface SparklinePoint {
  label: string;
  value: number;
  secondaryValue?: number;
  isAlert?: boolean;
}

export interface BarPoint {
  label: string;
  value: number;
  color?: string;
  isAlert?: boolean;
}

function makeTooltip(unit: string) {
  return function SimpleTooltip({ active, payload }: TooltipContentProps<ValueType, NameType>) {
    if (!active || !payload?.length) return null;
    const p = payload[0].payload as { label: string; value: number };
    return (
      <div className="chart-tooltip" role="status">
        <div className="chart-tooltip-title">{p.label}</div>
        <div className="chart-tooltip-row">
          <span>Value</span>
          <strong>
            {p.value.toLocaleString()}
            {unit}
          </strong>
        </div>
      </div>
    );
  };
}

const compact = (v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v));

function EmptyChart({ height }: { height: number }) {
  return (
    <div className="chart-empty" style={{ height }}>
      No time-series data available
    </div>
  );
}

export function SparklineAreaChart({
  data,
  height = 160,
  color = 'var(--color-primary)',
  unit = '',
}: {
  data: SparklinePoint[];
  height?: number;
  color?: string;
  unit?: string;
  title?: string;
}) {
  const id = useId().replace(/:/g, '');
  if (!data || data.length === 0) return <EmptyChart height={height} />;
  const Tip = makeTooltip(unit);

  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.2} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={chartTheme.grid} vertical={false} />
          <XAxis dataKey="label" tick={chartTheme.tick} tickLine={false} axisLine={false} minTickGap={28} />
          <YAxis tick={chartTheme.tick} tickLine={false} axisLine={false} width={40} tickFormatter={compact} />
          <Tooltip content={Tip} cursor={{ stroke: chartTheme.axis, strokeDasharray: '3 3' }} />
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            fill={`url(#${id})`}
            activeDot={{ r: 4 }}
            dot={(p) => {
              const { key, cx, cy, payload } = p as unknown as { key: string; cx: number; cy: number; payload: SparklinePoint };
              return payload.isAlert ? (
                <circle key={key} cx={cx} cy={cy} r={3.5} fill={chartTheme.warning} stroke="var(--color-bg-surface)" strokeWidth={1.5} />
              ) : (
                <g key={key} />
              );
            }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BarSeriesChart({
  data,
  height = 160,
  color = 'var(--color-primary)',
  unit = '',
}: {
  data: BarPoint[];
  height?: number;
  color?: string;
  unit?: string;
  title?: string;
}) {
  if (!data || data.length === 0) return <EmptyChart height={height} />;
  const Tip = makeTooltip(unit);

  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={chartTheme.grid} vertical={false} />
          <XAxis dataKey="label" tick={chartTheme.tick} tickLine={false} axisLine={false} minTickGap={28} />
          <YAxis tick={chartTheme.tick} tickLine={false} axisLine={false} width={40} allowDecimals={false} tickFormatter={compact} />
          <Tooltip content={Tip} cursor={{ fill: 'var(--color-bg-surface-hover)' }} />
          <Bar dataKey="value" radius={[3, 3, 0, 0]} maxBarSize={36}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.color || (d.isAlert ? chartTheme.warning : color)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

export function DonutChart({
  segments,
  size = 140,
  centerLabel,
  centerValue,
}: {
  segments: DonutSegment[];
  size?: number;
  centerLabel?: string;
  centerValue?: string;
}) {
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  const visible = segments.filter((s) => s.value > 0);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-5)', flexWrap: 'wrap' }}>
      <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
        <PieChart width={size} height={size}>
          <Pie
            data={total === 0 ? [{ label: 'none', value: 1, color: 'var(--color-bg-inset)' }] : visible}
            dataKey="value"
            nameKey="label"
            innerRadius={size * 0.34}
            outerRadius={size * 0.48}
            paddingAngle={visible.length > 1 ? 2 : 0}
            stroke="none"
            startAngle={90}
            endAngle={-270}
            isAnimationActive={false}
          >
            {(total === 0 ? [{ color: 'var(--color-bg-inset)' }] : visible).map((s, i) => (
              <Cell key={i} fill={s.color} />
            ))}
          </Pie>
          {total > 0 && (
            <Tooltip
              content={({ active, payload }: TooltipContentProps<ValueType, NameType>) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as DonutSegment;
                return (
                  <div className="chart-tooltip" role="status">
                    <div className="chart-tooltip-row">
                      <span className="chart-tooltip-dot" style={{ background: p.color }} />
                      {p.label}
                      <strong>
                        {p.value.toLocaleString()} ({((p.value / total) * 100).toFixed(1)}%)
                      </strong>
                    </div>
                  </div>
                );
              }}
            />
          )}
        </PieChart>
        {(centerValue || centerLabel) && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
            }}
          >
            {centerValue && <span style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>{centerValue}</span>}
            {centerLabel && <span style={{ fontSize: 10, color: 'var(--color-text-muted)', marginTop: 2 }}>{centerLabel}</span>}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 140 }}>
        {segments.map((seg, i) => {
          const pct = total ? Math.round((seg.value / total) * 1000) / 10 : 0;
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <span style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: seg.color, flexShrink: 0 }} />
                <span style={{ color: 'var(--color-text-secondary)' }} className="truncate">
                  {seg.label}
                </span>
              </div>
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                <strong>{seg.value.toLocaleString()}</strong> <span className="muted">· {pct}%</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HorizontalBarGauge({
  label,
  value,
  maxValue,
  displayValue,
  color = 'var(--color-primary)',
  sublabel,
}: {
  label: string;
  value: number;
  maxValue: number;
  displayValue: string;
  color?: string;
  sublabel?: string;
}) {
  const pct = Math.min(100, Math.max(2, Math.round((value / Math.max(maxValue, 1)) * 100)));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 12, gap: 8 }}>
        <span style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>
          {label}
          {sublabel && <span style={{ fontWeight: 400, color: 'var(--color-text-muted)', marginLeft: 6, fontSize: 11 }}>{sublabel}</span>}
        </span>
        <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{displayValue}</span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={maxValue}
        style={{ width: '100%', height: 6, backgroundColor: 'var(--color-bg-inset)', borderRadius: 999, overflow: 'hidden' }}
      >
        <div style={{ width: `${pct}%`, height: '100%', backgroundColor: color, borderRadius: 999, transition: 'width 0.45s var(--ease-out)' }} />
      </div>
    </div>
  );
}

/** Single KPI as a percentage ring (success rate, health). */
export function RadialGauge({
  value,
  max = 100,
  displayValue,
  label,
  color = 'var(--color-primary)',
  size = 132,
}: {
  value: number;
  max?: number;
  displayValue?: string;
  label?: string;
  color?: string;
  size?: number;
}) {
  const pct = Math.min(100, Math.max(0, (value / Math.max(max, 1)) * 100));
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }} role="img" aria-label={`${label ?? 'Value'} ${displayValue ?? Math.round(pct) + '%'}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--color-bg-inset)" strokeWidth={strokeWidth} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${(pct / 100) * circumference} ${circumference}`}
          style={{ transition: 'stroke-dasharray 0.6s var(--ease-out)' }}
        />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
        <span style={{ fontSize: size / 5, fontWeight: 700, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums' }}>{displayValue ?? `${Math.round(pct)}%`}</span>
        {label && <span style={{ fontSize: 10, color: 'var(--color-text-muted)', marginTop: 2 }}>{label}</span>}
      </div>
    </div>
  );
}
