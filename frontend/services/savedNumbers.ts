'use client';

import { useSyncExternalStore } from 'react';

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

const EMPTY: SavedNumber[] = [];
// The parsed list is kept, so a page with hundreds of stars reads storage once.
let raw: string | null = null;
let list = EMPTY;

function read(): SavedNumber[] {
  const now = localStorage.getItem(KEY);
  if (now === raw) return list;
  raw = now;
  try {
    const v = JSON.parse(now ?? '[]');
    list = Array.isArray(v) ? v.filter((x) => x && typeof x.landlineNumber === 'string') : EMPTY;
  } catch {
    list = EMPTY;
  }
  return list;
}

function write(next: SavedNumber[]) {
  localStorage.setItem(KEY, JSON.stringify(next.slice(0, MAX)));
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

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/** Saved numbers, kept in sync across components and tabs. */
export const useSavedNumbers = () => useSyncExternalStore(subscribe, read, () => EMPTY);

/** True/false only, so starring one number redraws one star. */
export const useIsSaved = (landlineNumber: string) =>
  useSyncExternalStore(subscribe, () => read().some((s) => s.landlineNumber === landlineNumber), () => false);

export function vCard(s: SavedNumber) {
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${s.officeName}`, `ORG:South Coast Railway${s.department ? `;${s.department}` : ''}`, `TEL;TYPE=WORK,VOICE:${s.landlineNumber}`];
  if (s.location) lines.push(`ADR;TYPE=WORK:;;${s.location};;;;India`);
  lines.push('END:VCARD');
  return lines.join('\r\n');
}
