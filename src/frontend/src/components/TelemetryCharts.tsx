'use client';

import React, { useState } from 'react';

export interface SparklinePoint {
  label: string;
  value: number;
  secondaryValue?: number;
  isAlert?: boolean;
}

export function SparklineAreaChart({
  data,
  height = 160,
  color = 'var(--color-primary)',
  unit = '',
  title,
}: {
  data: SparklinePoint[];
  height?: number;
  color?: string;
  unit?: string;
  title?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div style={{ height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-text-muted)', fontSize: '12px' }}>
        No time-series data available
      </div>
    );
  }

  const width = 560;
  const padX = 12;
  const padY = 18;
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const minVal = Math.min(...data.map((d) => d.value), 0);
  const range = Math.max(maxVal - minVal, 1);

  const points = data.map((d, i) => {
    const x = padX + (i / Math.max(data.length - 1, 1)) * (width - padX * 2);
    const y = height - padY - ((d.value - minVal) / range) * (height - padY * 2);
    return { x, y, ...d };
  });

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;
  const gradId = `grad-${(title || 'chart').replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: `${height}px`, overflow: 'visible', display: 'block' }}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Subtle horizontal grid lines */}
        {[0.25, 0.5, 0.75].map((pct) => {
          const gy = padY + pct * (height - padY * 2);
          return (
            <line
              key={pct}
              x1={padX}
              y1={gy}
              x2={width - padX}
              y2={gy}
              stroke="var(--color-border-subtle)"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          );
        })}

        {/* Area Fill */}
        <path d={areaPath} fill={`url(#${gradId})`} />

        {/* Line */}
        <path d={linePath} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

        {/* Interactive Points */}
        {points.map((p, i) => {
          const isHovered = hoverIdx === i;
          return (
            <g
              key={i}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{ cursor: 'pointer' }}
            >
              <circle cx={p.x} cy={p.y} r={12} fill="transparent" />
              <circle
                cx={p.x}
                cy={p.y}
                r={isHovered ? 5.5 : p.isAlert ? 4 : 2.5}
                fill={p.isAlert ? 'var(--color-warning)' : color}
                stroke="var(--color-bg-card)"
                strokeWidth="2"
                style={{ transition: 'r 0.15s ease' }}
              />
            </g>
          );
        })}
      </svg>

      {/* X-Axis Labels */}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--color-text-muted)', padding: '0 4px', marginTop: '2px' }}>
        <span>{data[0]?.label}</span>
        {data.length > 2 && <span>{data[Math.floor(data.length / 2)]?.label}</span>}
        <span>{data[data.length - 1]?.label}</span>
      </div>

      {/* Hover Tooltip */}
      {hoverIdx !== null && points[hoverIdx] && (
        <div
          style={{
            position: 'absolute',
            top: 4,
            right: 8,
            backgroundColor: 'var(--color-bg-elevated, #1e293b)',
            border: '1px solid var(--color-border-default)',
            borderRadius: 'var(--radius-sm)',
            padding: '4px 10px',
            fontSize: '11px',
            color: 'var(--color-text-primary)',
            boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
            pointerEvents: 'none',
          }}
        >
          <strong>{points[hoverIdx].label}:</strong> {points[hoverIdx].value.toLocaleString()}{unit}
        </div>
      )}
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
  const total = segments.reduce((acc, s) => acc + s.value, 0) || 1;
  const strokeWidth = 16;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const arcs = segments.map((seg, i) => {
    const precedingSum = segments.slice(0, i).reduce((acc, s) => acc + s.value, 0);
    const pct = seg.value / total;
    return {
      color: seg.color,
      dashArray: `${pct * circumference} ${circumference}`,
      dashOffset: -(precedingSum / total) * circumference,
    };
  });

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-5)', flexWrap: 'wrap' }}>
      <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--color-bg-subtle)"
            strokeWidth={strokeWidth}
          />
          {arcs.map((arc, i) => (
            <circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={arc.color}
              strokeWidth={strokeWidth}
              strokeDasharray={arc.dashArray}
              strokeDashoffset={arc.dashOffset}
              strokeLinecap="butt"
              style={{ transition: 'stroke-dasharray 0.4s ease' }}
            />
          ))}
        </svg>
        {(centerValue || centerLabel) && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              pointerEvents: 'none',
            }}
          >
            {centerValue && <span style={{ fontSize: '18px', fontWeight: 700, lineHeight: 1.1 }}>{centerValue}</span>}
            {centerLabel && <span style={{ fontSize: '10px', color: 'var(--color-text-muted)', marginTop: 2 }}>{centerLabel}</span>}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, minWidth: 140 }}>
        {segments.map((seg, i) => {
          const pct = Math.round((seg.value / total) * 1000) / 10;
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ width: 10, height: 10, borderRadius: '3px', backgroundColor: seg.color, display: 'inline-block' }} />
                <span style={{ color: 'var(--color-text-secondary)' }}>{seg.label}</span>
              </div>
              <span style={{ fontWeight: 600 }}>{pct}%</span>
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: '12px' }}>
        <span style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>
          {label}
          {sublabel && <span style={{ fontWeight: 400, color: 'var(--color-text-muted)', marginLeft: 6, fontSize: '11px' }}>{sublabel}</span>}
        </span>
        <span style={{ fontWeight: 600, color }}>{displayValue}</span>
      </div>
      <div style={{ width: '100%', height: '8px', backgroundColor: 'var(--color-bg-subtle)', borderRadius: '999px', overflow: 'hidden' }}>
        <div
          style={{
            width: `${pct}%`,
            height: '100%',
            backgroundColor: color,
            borderRadius: '999px',
            transition: 'width 0.45s cubic-bezier(0.4, 0, 0.2, 1)',
          }}
        />
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------
   Radial ring gauge — single KPI as a percentage ring (health, success rate).
   -------------------------------------------------------------------------- */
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
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dash = (pct / 100) * circumference;

  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--color-bg-subtle)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
          style={{ transition: 'stroke-dasharray 0.6s var(--ease-out)' }}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          pointerEvents: 'none',
        }}
      >
        <span style={{ fontSize: size / 5, fontWeight: 700, lineHeight: 1.05, color: 'var(--color-text-primary)' }}>
          {displayValue ?? `${Math.round(pct)}%`}
        </span>
        {label && <span style={{ fontSize: 10, color: 'var(--color-text-muted)', marginTop: 2 }}>{label}</span>}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------
   Vertical bar series — time-bucketed counts (errors, activity, adoption).
   -------------------------------------------------------------------------- */
export interface BarPoint {
  label: string;
  value: number;
  color?: string;
  isAlert?: boolean;
}

export function BarSeriesChart({
  data,
  height = 160,
  color = 'var(--color-primary)',
  unit = '',
  title,
}: {
  data: BarPoint[];
  height?: number;
  color?: string;
  unit?: string;
  title?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div style={{ height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-text-muted)', fontSize: '12px' }}>
        No time-series data available
      </div>
    );
  }

  const max = Math.max(...data.map((d) => d.value), 1);
  const plotHeight = height - 16;

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height, paddingTop: 12 }}>
        {data.map((d, i) => {
          const h = Math.max(3, (d.value / max) * plotHeight);
          const isHovered = hoverIdx === i;
          const barColor = d.color || (d.isAlert ? 'var(--color-warning)' : color);
          return (
            <div
              key={i}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{ flex: 1, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', height: '100%', cursor: 'pointer' }}
            >
              <div
                style={{
                  width: '100%',
                  maxWidth: 38,
                  height: h,
                  borderRadius: '4px 4px 2px 2px',
                  background: barColor,
                  opacity: isHovered ? 1 : 0.82,
                  transform: isHovered ? 'scaleY(1.03)' : 'scaleY(1)',
                  transformOrigin: 'bottom',
                  transition: 'height 0.45s var(--ease-out), opacity 0.15s ease, transform 0.15s ease',
                }}
              />
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--color-text-muted)', marginTop: 6 }}>
        <span>{data[0]?.label}</span>
        {data.length > 2 && <span>{data[Math.floor(data.length / 2)]?.label}</span>}
        <span>{data[data.length - 1]?.label}</span>
      </div>

      {hoverIdx !== null && data[hoverIdx] && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            right: 8,
            backgroundColor: 'var(--color-bg-elevated, #1e293b)',
            border: '1px solid var(--color-border-default)',
            borderRadius: 'var(--radius-sm)',
            padding: '4px 10px',
            fontSize: '11px',
            color: 'var(--color-text-primary)',
            boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
            pointerEvents: 'none',
          }}
        >
          <strong>{data[hoverIdx].label}:</strong> {data[hoverIdx].value.toLocaleString()}
          {unit}
        </div>
      )}
    </div>
  );
}
