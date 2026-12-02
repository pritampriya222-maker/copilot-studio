'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { resolveNav } from '../lib/nav';

/** Tab bar for sibling pages in the current navigation section. Renders nothing for single-page sections. */
export function SectionTabs() {
  const pathname = usePathname();
  const resolved = resolveNav(pathname);
  if (!resolved || resolved.section.pages.length < 2) return null;

  return (
    <nav className="section-tabs" aria-label={`${resolved.section.label} pages`}>
      <span className="section-tabs-title">{resolved.section.label}</span>
      {resolved.section.pages.map((page) => {
        const active = page.href === resolved.page.href;
        return (
          <Link key={page.href} href={page.href} className={`section-tab${active ? ' section-tab-active' : ''}`} aria-current={active ? 'page' : undefined}>
            {page.label}
          </Link>
        );
      })}
    </nav>
  );
}
