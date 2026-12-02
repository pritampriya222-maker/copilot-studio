'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icons } from './icons';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export const Sidebar: React.FC = () => {
  const pathname = usePathname();

  // Navigation mirrors the UI Information Architecture spec:
  // every platform surface is reachable from a single grouped hierarchy.
  const navSections: NavSection[] = [
    {
      title: 'Ecosystem',
      items: [{ label: 'Executive Dashboard', href: '/dashboard', icon: <Icons.Overview size={16} /> }],
    },
    {
      title: 'Agent Governance',
      items: [{ label: 'Agent Inventory', href: '/agents', icon: <Icons.Agent size={16} /> }],
    },
    {
      title: 'Observability & Forensics',
      items: [
        { label: 'Telemetry & Health', href: '/observability', icon: <Icons.Observability size={16} /> },
        { label: 'Conversations', href: '/conversations', icon: <Icons.Conversation size={16} /> },
        { label: 'Diagnostics & Errors', href: '/diagnostics', icon: <Icons.AlertCircle size={16} /> },
        { label: 'Usage Analytics', href: '/analytics', icon: <Icons.Analytics size={16} /> },
      ],
    },
    {
      title: 'Security & Audit',
      items: [
        { label: 'Access & Sharing', href: '/access', icon: <Icons.Shield size={16} /> },
        { label: 'Audit Trail', href: '/audit', icon: <Icons.Audit size={16} /> },
      ],
    },
    {
      title: 'Directory',
      items: [
        { label: 'Users', href: '/users', icon: <Icons.User size={16} /> },
        { label: 'Groups', href: '/groups', icon: <Icons.Users size={16} /> },
        { label: 'Directory Overview', href: '/directory', icon: <Icons.Book size={16} /> },
      ],
    },
    {
      title: 'Platform Settings',
      items: [
        { label: 'Administration', href: '/admin', icon: <Icons.Admin size={16} /> },
        { label: 'Integrations', href: '/admin/integrations', icon: <Icons.Integrations size={16} /> },
        { label: 'Connectors & Sync', href: '/settings/connectors', icon: <Icons.Database size={16} /> },
      ],
    },
  ];

  return (
    <aside className="app-sidebar" aria-label="Primary navigation">
      {/* Brand Header */}
      <div className="sidebar-brand">
        <div className="sidebar-brand-mark">AG</div>
        <div>
          <div className="sidebar-brand-title">Agent Governance</div>
          <div className="sidebar-brand-sub">Contoso Enterprise</div>
        </div>
      </div>

      {/* Navigation Groupings */}
      <nav className="nav-scroll">
        {navSections.map((sec) => (
          <div key={sec.title}>
            <div className="nav-group-title">{sec.title}</div>
            <div className="nav-list">
              {sec.items.map((item) => {
                const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`nav-link${isActive ? ' nav-link-active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <span className="nav-link-icon">{item.icon}</span>
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer Info */}
      <div className="sidebar-footer">
        <div className="sidebar-status-row">
          <span className="pulse-dot" style={{ '--tile-accent': 'var(--color-success)' } as React.CSSProperties} />
          <span>Sync Engine: Healthy</span>
        </div>
        <div className="sidebar-status-row">
          <Icons.Cpu size={12} />
          <span>Mode: Mock Simulator</span>
        </div>
      </div>
    </aside>
  );
};
