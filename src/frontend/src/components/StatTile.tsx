import React from 'react';

interface StatTileProps {
  label: string;
  value: string | number;
  delta?: string;
  isPositive?: boolean;
  subtext?: string;
  icon?: React.ReactNode;
  accent?: string;
  badge?: string;
}

/**
 * Compact KPI tile with an accent rail, icon chip and trend delta.
 * Uses the shared `.stat-tile` design-system classes.
 */
export const StatTile: React.FC<StatTileProps> = ({
  label,
  value,
  delta,
  isPositive = true,
  subtext,
  icon,
  accent = 'var(--color-primary)',
  badge,
}) => {
  return (
    <div className="stat-tile" style={{ '--tile-accent': accent } as React.CSSProperties}>
      <div className="stat-tile-top">
        <span className="stat-tile-label">{label}</span>
        {icon ? (
          <span className="stat-tile-icon">{icon}</span>
        ) : badge ? (
          <span className="badge badge-draft">{badge}</span>
        ) : null}
      </div>
      <div className="stat-tile-value">{value}</div>
      {(delta || subtext) && (
        <div className="stat-tile-meta">
          {delta ? (
            <span className={`stat-delta ${isPositive ? 'stat-delta-positive' : 'stat-delta-negative'}`}>{delta}</span>
          ) : (
            <span />
          )}
          {subtext && <span>{subtext}</span>}
        </div>
      )}
    </div>
  );
};
