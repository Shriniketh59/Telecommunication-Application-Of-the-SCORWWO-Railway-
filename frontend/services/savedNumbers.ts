'use client';

import { useEffect, useState } from 'react';

export interface SavedNumber {
  landlineNumber: string;
  officeName: string;
  department?: string;
  railwayDivision?: string;
  location?: string;
  savedAt: string;
}

const KEY = 'rly_saved_numbers';
const EVENT = 'rly-saved-changed';
const MAX = 100;

function read(): SavedNumber[] {
  if (typeof window === 'undefined') return [];
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => x && typeof x.landlineNumber === 'string') : [];
  } catch {
    return [];
  }
}

function write(list: SavedNumber[]) {
  localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  window.dispatchEvent(new Event(EVENT));
}

export function toggleSaved(item: Omit<SavedNumber, 'savedAt'>): boolean {
  const list = read();
  if (list.some((s) => s.landlineNumber === item.landlineNumber)) {
    write(list.filter((s) => s.landlineNumber !== item.landlineNumber));
    return false;
  }
  write([{ ...item, savedAt: new Date().toISOString() }, ...list]);
  return true;
}

export function removeSaved(n: string) {
  write(read().filter((s) => s.landlineNumber !== n));
}

/** Saved numbers, kept in sync across components and tabs. */
export function useSavedNumbers() {
  const [list, setList] = useState<SavedNumber[]>([]);
  useEffect(() => {
    const sync = () => setList(read());
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  return list;
}

export function vCard(s: SavedNumber) {
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${s.officeName}`, `ORG:South Coast Railway${s.department ? `;${s.department}` : ''}`, `TEL;TYPE=WORK,VOICE:${s.landlineNumber}`];
  if (s.location) lines.push(`ADR;TYPE=WORK:;;${s.location};;;;India`);
  lines.push('END:VCARD');
  return lines.join('\r\n');
}
