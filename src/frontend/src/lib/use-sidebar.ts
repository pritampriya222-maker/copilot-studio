'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';

type SidebarState = 'open' | 'closed';

const STORAGE_KEY = 'nav-drawer';
const NARROW_QUERY = '(max-width: 1100px)';

let state: SidebarState = 'open';
let initialised = false;
const listeners = new Set<() => void>();

function emit() {
  if (typeof document !== 'undefined') document.documentElement.dataset.sidebar = state;
  listeners.forEach((l) => l());
}

function set(next: SidebarState, persist = true) {
  state = next;
  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* storage can be unavailable */
    }
  }
  emit();
}

function init() {
  if (initialised) return;
  initialised = true;
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  const narrow = window.matchMedia(NARROW_QUERY).matches;
  // Narrow screens always start closed (the drawer overlays content there).
  state = narrow ? 'closed' : stored === 'closed' ? 'closed' : 'open';
  emit();
}

/** Shared drawer state for the top bar's menu button and the sidebar. */
export function useSidebar() {
  useEffect(init, []);
  const current = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => 'open' as SidebarState
  );
  const toggle = useCallback(() => set(state === 'open' ? 'closed' : 'open'), []);
  /** Closes the drawer after navigation, but only where it overlays the content. */
  const closeIfNarrow = useCallback(() => {
    if (window.matchMedia(NARROW_QUERY).matches) set('closed', false);
  }, []);
  const close = useCallback(() => set('closed', false), []);
  return { open: current === 'open', toggle, close, closeIfNarrow };
}
