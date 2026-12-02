import React from 'react';

interface MetricCardProps {
  label: string;
  value: string | number;
  delta?: string;
  isPositive?: boolean;
  subtext?: string;
  badge?: string;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  delta,
  isPositive = true,
  subtext,
  badge,
}) => {
  return (
    <div className="metric-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="metric-label">{label}</span>
        {badge && <span className="badge badge-draft">{badge}</span>}
      </div>
      <div className="metric-value">
        {value}
        {delta && (
          <span className={`metric-delta ${isPositive ? 'metric-delta-positive' : 'metric-delta-negative'}`}>
            {delta}
          </span>
        )}
      </div>
      {subtext && (
        <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
          {subtext}
        </span>
      )}
    </div>
  );
};
