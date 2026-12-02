'use client';

import React from 'react';
import Link from 'next/link';
import { PersonaSwitcher } from './PersonaSwitcher';
import { CommandPalette } from './CommandPalette';
import { LogoMark } from './LogoMark';
import { useSidebar } from '../lib/use-sidebar';

export const TopBar: React.FC = () => {
  const { open, toggle } = useSidebar();

  return (
    <header className="app-header">
      <button
        type="button"
        className="menu-button"
        onClick={toggle}
        aria-label="Main menu"
        aria-expanded={open}
        aria-controls="app-drawer"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      <Link href="/dashboard" className="header-brand">
        <LogoMark />
        <span className="header-brand-text">Agent Governance</span>
      </Link>

      <span className="header-tenant" title="Single-tenant Entra ID">
        Contoso Production
      </span>

      <div className="header-search">
        <CommandPalette />
      </div>

      <PersonaSwitcher />
    </header>
  );
};
