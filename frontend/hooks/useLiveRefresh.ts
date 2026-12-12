'use client';

import { useEffect, useRef } from 'react';

export interface LiveEvent {
  type: string;
  data: Record<string, unknown>;
}

/** Calls `onEvent` whenever the admin live stream delivers a matching event. */
export function useLiveRefresh(onEvent: (e: LiveEvent) => void, types?: string[]) {
  const cb = useRef(onEvent);
  cb.current = onEvent;
  const key = types?.join(',') ?? '';
  useEffect(() => {
    const wanted = key ? key.split(',') : null;
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<LiveEvent>).detail;
      if (!wanted || wanted.includes(detail.type)) cb.current(detail);
    };
    window.addEventListener('rly-live', handler);
    return () => window.removeEventListener('rly-live', handler);
  }, [key]);
}
