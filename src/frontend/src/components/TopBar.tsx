'use client';

import React from 'react';
import { PersonaSwitcher } from './PersonaSwitcher';
import { CommandPalette } from './CommandPalette';

interface TopBarProps {
  title?: string;
  breadcrumbs?: React.ReactNode;
}

export const TopBar: React.FC<TopBarProps> = ({ title, breadcrumbs }) => {
  return (
    <header className="app-header">
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flex: 1, minWidth: 0 }}>
        {breadcrumbs ? (
          breadcrumbs
        ) : (
          <>
            <h1 style={{ fontSize: 'var(--font-size-md)', fontWeight: 700, margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {title || 'Enterprise Agent Governance & Observability'}
            </h1>
            <span className="badge badge-info" style={{ fontSize: '11px', whiteSpace: 'nowrap' }}>
              Contoso Production • Single-Tenant Entra ID
            </span>
          </>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
        <CommandPalette />

        {/* Persona Switcher */}
        <PersonaSwitcher />
      </div>
    </header>
  );
};
