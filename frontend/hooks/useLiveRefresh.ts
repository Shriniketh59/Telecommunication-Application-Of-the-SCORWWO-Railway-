'use client';

import { useEffect, useRef } from 'react';

export interface LiveEvent {
  type: string;
  data: Record<string, unknown>;
}

const WAIT_MS = 800;

/**
 * Reloads a screen when the admin live stream reports one of `types`.
 * A burst (a bulk update of 100 complaints) causes one reload, not 100, and a hidden tab
 * waits until it is shown again. Pass `id` to react to one complaint only.
 */
export function useLiveRefresh(onEvent: () => void, types: string[], id?: string) {
  const cb = useRef(onEvent);
  cb.current = onEvent;
  const key = types.join(',');
  useEffect(() => {
    const wanted = key.split(',');
    let timer: ReturnType<typeof setTimeout> | undefined;
    let missed = false;
    const run = () => {
      timer = undefined;
      missed = document.hidden;
      if (!missed) cb.current();
    };
    const onLive = (ev: Event) => {
      const { type, data } = (ev as CustomEvent<LiveEvent>).detail;
      if (wanted.includes(type) && (!id || data.id === id)) timer ??= setTimeout(run, WAIT_MS);
    };
    const onVisible = () => {
      if (missed && !document.hidden) run();
    };
    window.addEventListener('rly-live', onLive);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('rly-live', onLive);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [key, id]);
}
