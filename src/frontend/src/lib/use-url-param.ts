'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * State mirrored into a URL query parameter, so a filter survives reloads, back/forward
 * and can be shared as a link. Reads on mount (SSR-safe, no Suspense boundary needed) and
 * writes with history.replaceState so it does not pollute browser history.
 * Values not in `allowed` are ignored and the default is used.
 */
export function useUrlParam<T extends string>(key: string, defaultValue: T, allowed?: readonly T[]) {
  const [value, setValue] = useState<T>(defaultValue);

  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get(key);
    if (raw && (!allowed || (allowed as readonly string[]).includes(raw))) setValue(raw as T);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const update = useCallback(
    (next: T) => {
      setValue(next);
      const url = new URL(window.location.href);
      if (next === defaultValue) url.searchParams.delete(key);
      else url.searchParams.set(key, next);
      window.history.replaceState(null, '', url);
    },
    [key, defaultValue]
  );

  return [value, update] as const;
}
