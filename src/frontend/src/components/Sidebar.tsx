'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icons } from './icons';
import { NAV_SECTIONS, resolveNav } from '../lib/nav';

const STORAGE_KEY = 'sidebar-collapsed';

export const Sidebar: React.FC = () => {
  const pathname = usePathname();
  const activeSectionId = resolveNav(pathname)?.section.id;
  const [collapsed, setCollapsed] = useState(false);

  // Restore the persisted preference after mount (storage can be unavailable).
  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) === '1') setCollapsed(true);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.sidebar = collapsed ? 'collapsed' : 'expanded';
    try {
      localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  return (
    <aside className="app-sidebar" aria-label="Primary navigation">
      <div className="sidebar-brand">
        <div className="sidebar-brand-mark">AG</div>
        <div className="sidebar-label">
          <div className="sidebar-brand-title">Agent Governance</div>
          <div className="sidebar-brand-sub">Contoso Enterprise</div>
        </div>
      </div>

      <nav className="nav-scroll">
        <div className="nav-list">
          {NAV_SECTIONS.map((section) => {
            const Icon = Icons[section.icon];
            const isActive = section.id === activeSectionId;
            return (
              <Link
                key={section.id}
                href={section.pages[0].href}
                className={`nav-link${isActive ? ' nav-link-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                title={collapsed ? section.label : undefined}
              >
                <span className="nav-link-icon">
                  <Icon size={16} />
                </span>
                <span className="sidebar-label">{section.label}</span>
                {section.pages.length > 1 && <span className="nav-link-badge sidebar-label">{section.pages.length}</span>}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-status-row" title="Sync engine healthy">
          <span className="pulse-dot" style={{ '--tile-accent': 'var(--color-success)' } as React.CSSProperties} />
          <span className="sidebar-label">Sync engine: healthy</span>
        </div>
        <div className="sidebar-status-row" title="Mock simulator mode">
          <Icons.Cpu size={12} />
          <span className="sidebar-label">Mode: mock simulator</span>
        </div>
        <button
          type="button"
          className="sidebar-toggle"
          onClick={() => setCollapsed((c) => !c)}
          aria-pressed={collapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <span style={{ display: 'inline-flex', transform: collapsed ? 'none' : 'rotate(180deg)' }}>
            <Icons.ChevronRight size={14} />
          </span>
          <span className="sidebar-label">Collapse</span>
        </button>
      </div>
    </aside>
  );
};
