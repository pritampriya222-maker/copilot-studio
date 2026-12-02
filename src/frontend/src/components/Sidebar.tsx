'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icons } from './icons';
import { NAV_SECTIONS, resolveNav } from '../lib/nav';
import { useSidebar } from '../lib/use-sidebar';

/**
 * Navigation drawer. Sits below the top bar and is toggled by the top bar's menu button.
 * Sections with several pages expand in place; the active section opens automatically.
 */
export const Sidebar: React.FC = () => {
  const pathname = usePathname();
  const resolved = resolveNav(pathname);
  const { open, close, closeIfNarrow } = useSidebar();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  // Keep the section that contains the current page open.
  useEffect(() => {
    if (resolved) setExpanded((e) => (e[resolved.section.id] ? e : { ...e, [resolved.section.id]: true }));
  }, [resolved]);

  return (
    <>
      <div className="sidebar-scrim" onClick={close} aria-hidden />
      <aside id="app-drawer" className="app-sidebar" aria-label="Primary navigation" aria-hidden={!open}>
        <nav className="nav-scroll">
          {NAV_SECTIONS.map((section) => {
            const Icon = Icons[section.icon];
            const sectionActive = resolved?.section.id === section.id;
            const multi = section.pages.length > 1;
            const isOpen = !!expanded[section.id];

            if (!multi) {
              const page = section.pages[0];
              return (
                <Link
                  key={section.id}
                  href={page.href}
                  className={`nav-row${sectionActive ? ' nav-row-active' : ''}`}
                  aria-current={sectionActive ? 'page' : undefined}
                  onClick={closeIfNarrow}
                  tabIndex={open ? 0 : -1}
                >
                  <span className="nav-row-icon"><Icon size={18} /></span>
                  <span className="nav-row-label">{section.label}</span>
                </Link>
              );
            }

            return (
              <div key={section.id} className="nav-group">
                <button
                  type="button"
                  className={`nav-row${sectionActive && !isOpen ? ' nav-row-active' : ''}`}
                  aria-expanded={isOpen}
                  aria-controls={`nav-sub-${section.id}`}
                  onClick={() => setExpanded((e) => ({ ...e, [section.id]: !isOpen }))}
                  tabIndex={open ? 0 : -1}
                >
                  <span className="nav-row-icon"><Icon size={18} /></span>
                  <span className="nav-row-label">{section.label}</span>
                  <span className={`nav-row-chevron${isOpen ? ' nav-row-chevron-open' : ''}`} aria-hidden>
                    <Icons.ChevronDown size={14} />
                  </span>
                </button>
                {isOpen && (
                  <div id={`nav-sub-${section.id}`} className="nav-sub">
                    {section.pages.map((page) => {
                      const active = resolved?.page.href === page.href;
                      return (
                        <Link
                          key={page.href}
                          href={page.href}
                          className={`nav-sub-link${active ? ' nav-sub-link-active' : ''}`}
                          aria-current={active ? 'page' : undefined}
                          onClick={closeIfNarrow}
                          tabIndex={open ? 0 : -1}
                        >
                          {page.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-status-row">
            <span className="pulse-dot" style={{ '--tile-accent': 'var(--color-success)' } as React.CSSProperties} />
            <span>Sync engine: healthy</span>
          </div>
          <div className="sidebar-status-row">
            <Icons.Cpu size={12} />
            <span>Mode: mock simulator</span>
          </div>
        </div>
      </aside>
    </>
  );
};
