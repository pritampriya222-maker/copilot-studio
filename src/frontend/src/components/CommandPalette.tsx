'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icons } from './icons';
import { NAV_SECTIONS } from '../lib/nav';
import { apiClient } from '../lib/api-client';

interface Entry {
  id: string;
  group: 'Pages' | 'Agents' | 'Search';
  label: string;
  sub?: string;
  href: string;
  haystack: string;
}

const PAGE_ENTRIES: Entry[] = NAV_SECTIONS.flatMap((s) =>
  s.pages.map((p) => ({
    id: `page:${p.href}`,
    group: 'Pages' as const,
    label: p.label,
    sub: s.label,
    href: p.href,
    haystack: `${p.label} ${s.label} ${p.keywords ?? ''}`.toLowerCase(),
  }))
);

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [agentEntries, setAgentEntries] = useState<Entry[]>([]);
  const [agentsLoaded, setAgentsLoaded] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const close = useCallback(() => {
    setOpen(false);
    setQuery('');
    setActive(0);
    returnFocusRef.current?.focus();
  }, []);

  const openPalette = useCallback(() => {
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    setOpen(true);
  }, []);

  // Global shortcuts: Ctrl/Cmd+K anywhere, "/" when not typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName) || (e.target as HTMLElement)?.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openPalette();
      } else if (e.key === '/' && !typing && !open) {
        e.preventDefault();
        openPalette();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, openPalette]);

  // Agents load lazily on first open.
  useEffect(() => {
    if (!open || agentsLoaded) return;
    setAgentsLoaded(true);
    apiClient
      .getAgents({ pageSize: 100 })
      .then((res) =>
        setAgentEntries(
          (res?.items ?? []).map((a) => ({
            id: `agent:${a.id}`,
            group: 'Agents' as const,
            label: a.displayName,
            sub: [a.departmentCode, a.publicationStatus].filter(Boolean).join(' · '),
            href: `/agents/${a.id}`,
            haystack: `${a.displayName} ${a.departmentName ?? ''} ${a.departmentCode ?? ''} ${a.primaryOwnerName ?? ''}`.toLowerCase(),
          }))
        )
      )
      .catch(() => setAgentsLoaded(false));
  }, [open, agentsLoaded]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const results = useMemo(() => {
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    const all = [...PAGE_ENTRIES, ...agentEntries];
    const matched = tokens.length ? all.filter((e) => tokens.every((t) => e.haystack.includes(t))) : PAGE_ENTRIES;
    const limited = matched.slice(0, 12);
    if (query.trim()) {
      limited.push({
        id: 'search',
        group: 'Search',
        label: `Search agents for "${query.trim()}"`,
        href: `/agents?search=${encodeURIComponent(query.trim())}`,
        haystack: '',
      });
    }
    return limited;
  }, [query, agentEntries]);

  const go = (entry: Entry) => {
    router.push(entry.href);
    close();
  };

  const onInputKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault();
      go(results[active]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  };

  return (
    <>
      <button type="button" className="cmdk-trigger" onClick={openPalette} aria-label="Open search and command palette" aria-keyshortcuts="Control+K Meta+K">
        <Icons.Search size={14} />
        <span>Search agents and pages</span>
        <kbd>Ctrl K</kbd>
      </button>

      {open && (
        <div className="cmdk-overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
          <div className="cmdk-panel" role="dialog" aria-modal="true" aria-label="Search and navigate">
            <input
              ref={inputRef}
              className="cmdk-input"
              placeholder="Jump to a page or find an agent…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onInputKey}
              role="combobox"
              aria-expanded="true"
              aria-controls="cmdk-list"
              aria-activedescendant={results[active] ? `cmdk-${results[active].id}` : undefined}
              aria-autocomplete="list"
            />
            <div className="cmdk-list" id="cmdk-list" role="listbox">
              {results.length === 0 && <div className="cmdk-empty">No matches.</div>}
              {results.map((entry, i) => {
                const header = i === 0 || results[i - 1].group !== entry.group ? entry.group : null;
                return (
                  <React.Fragment key={entry.id}>
                    {header && <div className="cmdk-group">{header}</div>}
                    <button
                      type="button"
                      id={`cmdk-${entry.id}`}
                      role="option"
                      aria-selected={i === active}
                      className="cmdk-item"
                      onMouseMove={() => setActive(i)}
                      onClick={() => go(entry)}
                    >
                      <span>{entry.label}</span>
                      {entry.sub && <span className="cmdk-item-sub">{entry.sub}</span>}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
            <div className="cmdk-hint">
              <span><kbd>↑↓</kbd>navigate</span>
              <span><kbd>↵</kbd>open</span>
              <span><kbd>Esc</kbd>close</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
