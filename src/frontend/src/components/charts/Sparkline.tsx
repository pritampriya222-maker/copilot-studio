'use client';

import React, { useId } from 'react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';

/** Axis-less trend line for KPI cards and table rows. Decorative: the value is stated in text next to it. */
export function Sparkline({
  values,
  color = 'var(--color-primary)',
  height = 36,
}: {
  values: number[];
  color?: string;
  height?: number;
}) {
  const id = useId().replace(/:/g, '');
  if (values.length < 2) return <div style={{ height }} aria-hidden />;
  const data = values.map((v, i) => ({ i, v }));
  return (
    <div style={{ height, width: '100%' }} aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 2, left: 0 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="v"
            stroke={color}
            strokeWidth={1.75}
            fill={`url(#${id})`}
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
