import React from 'react';

interface StatusBadgeProps {
  status: any;
  type?: 'status' | 'classification' | 'severity' | 'sync';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, type = 'status' }) => {
  const getDisplayStatus = (): string => {
    if (status === null || status === undefined) return 'Unknown';
    if (typeof status === 'number') {
      const numMap: Record<number, string> = {
        0: 'Healthy',
        1: 'Published',
        2: 'Draft',
        3: 'Suspended',
      };
      return numMap[status] || String(status);
    }
    return String(status);
  };

  const display = getDisplayStatus();

  const getBadgeClass = () => {
    const s = display.toLowerCase();
    if (['published', 'completed', 'healthy', 'active', '0'].includes(s)) {
      return 'badge-published';
    }
    if (['draft', 'running', 'user', 'viewer', 'inreview'].includes(s)) {
      return 'badge-draft';
    }
    if (['warning', 'degraded', 'confidential', 'contributor'].includes(s)) {
      return 'badge-warning';
    }
    if (['suspended', 'archived', 'error', 'failed', 'critical', 'restricted', 'errorterminated'].includes(s)) {
      return 'badge-danger';
    }
    return 'badge-info';
  };

  return (
    <span className={`badge ${getBadgeClass()}`}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: 'currentColor' }} />
      {display}
    </span>
  );
};
