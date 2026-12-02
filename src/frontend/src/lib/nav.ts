import type { Icons } from '../components/icons';

export type IconKey = keyof typeof Icons;

export interface NavPage {
  label: string;
  href: string;
  /** Extra words matched by the command palette. */
  keywords?: string;
}

export interface NavSection {
  id: string;
  label: string;
  icon: IconKey;
  pages: NavPage[];
}

/**
 * Single source of truth for navigation. Routes are unchanged; sections only group them.
 * Sidebar shows one entry per section, SectionTabs shows the pages within it, and the
 * command palette searches every page.
 */
export const NAV_SECTIONS: NavSection[] = [
  { id: 'overview', label: 'Overview', icon: 'Overview', pages: [{ label: 'Executive Dashboard', href: '/dashboard', keywords: 'home kpi health' }] },
  { id: 'agents', label: 'Agents', icon: 'Agent', pages: [{ label: 'Agent Inventory', href: '/agents', keywords: 'bots copilot catalog' }] },
  {
    id: 'observability',
    label: 'Observability',
    icon: 'Observability',
    pages: [
      { label: 'Telemetry & Health', href: '/observability', keywords: 'latency traces metrics' },
      { label: 'Conversations', href: '/conversations', keywords: 'transcripts sessions chat' },
      { label: 'Diagnostics & Errors', href: '/diagnostics', keywords: 'incidents failures exceptions' },
      { label: 'Usage Analytics', href: '/analytics', keywords: 'adoption tokens spend models' },
    ],
  },
  {
    id: 'security',
    label: 'Access & Audit',
    icon: 'Shield',
    pages: [
      { label: 'Access & Sharing', href: '/access', keywords: 'shares permissions matrix' },
      { label: 'Audit Trail', href: '/audit', keywords: 'compliance forensics log' },
    ],
  },
  {
    id: 'directory',
    label: 'Directory',
    icon: 'Users',
    pages: [
      { label: 'Overview', href: '/directory', keywords: 'departments entra' },
      { label: 'Users', href: '/users', keywords: 'employees people upn' },
      { label: 'Groups', href: '/groups', keywords: 'entra security groups' },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: 'Admin',
    pages: [
      { label: 'Administration', href: '/admin', keywords: 'rbac roles' },
      { label: 'Integrations', href: '/admin/integrations', keywords: 'providers microsoft' },
      { label: 'Connectors & Sync', href: '/settings/connectors', keywords: 'sync graph dataverse' },
    ],
  },
];

/** Finds the section and page whose href is the longest prefix of `pathname`. */
export function resolveNav(pathname: string): { section: NavSection; page: NavPage } | null {
  let best: { section: NavSection; page: NavPage } | null = null;
  for (const section of NAV_SECTIONS) {
    for (const page of section.pages) {
      const match = pathname === page.href || pathname.startsWith(`${page.href}/`);
      if (match && (!best || page.href.length > best.page.href.length)) best = { section, page };
    }
  }
  return best;
}
