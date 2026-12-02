'use client';

import React from 'react';
import { PersonaSwitcher } from './PersonaSwitcher';
import { Icons } from './icons';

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
        {/* Global Search Input */}
        <div style={{ position: 'relative' }}>
          <input
            type="text"
            placeholder="Search agents, sessions, errors (Press / or Ctrl+K)..."
            onKeyDown={(e) => {
              if (e.key === 'Enter' && e.currentTarget.value.trim()) {
                window.location.href = `/agents?search=${encodeURIComponent(e.currentTarget.value.trim())}`;
              }
            }}
            style={{
              padding: '6px 36px 6px 32px',
              borderRadius: 'var(--radius-full)',
              border: '1px solid var(--color-border-default)',
              backgroundColor: 'var(--color-bg-canvas)',
              fontSize: 'var(--font-size-xs)',
              width: 320,
              outline: 'none',
              transition: 'all 0.15s ease',
            }}
          />
          <span
            style={{
              position: 'absolute',
              left: 10,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--color-text-muted)',
              display: 'flex',
              alignItems: 'center',
              pointerEvents: 'none',
            }}
          >
            <Icons.Search size={14} />
          </span>
          <kbd
            style={{
              position: 'absolute',
              right: 8,
              top: '50%',
              transform: 'translateY(-50%)',
              padding: '1px 5px',
              fontSize: '10px',
              color: 'var(--color-text-muted)',
              backgroundColor: 'var(--color-bg-inset)',
              border: '1px solid var(--color-border-subtle)',
              borderRadius: 'var(--radius-sm)',
              fontFamily: 'var(--font-family-mono)',
              pointerEvents: 'none',
            }}
          >
            ⌘K
          </kbd>
        </div>

        {/* Persona Switcher */}
        <PersonaSwitcher />
      </div>
    </header>
  );
};
