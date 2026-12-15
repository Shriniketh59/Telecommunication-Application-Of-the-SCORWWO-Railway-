'use client';

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Phone, Search } from 'lucide-react';
import { publicApi } from '@/services/publicApi';
import { useDebounce } from '@/hooks/useDebounce';
import { normalizeDigits } from '@/services/constants';

const HAS_LETTER = /[A-Za-z]/;
const SEARCH_INPUT_PATTERN = /^[A-Za-z0-9 &.,'()/+\-]*$/;
import type { Suggestion } from '@/types';

interface Props {
  initialQuery?: string;
  size?: 'lg' | 'md';
  autoFocus?: boolean;
}

/** Landline search box with type-ahead suggestions (combobox pattern). */
export function SearchBar({ initialQuery = '', size = 'lg', autoFocus }: Props) {
  const router = useRouter();
  const listId = useId();
  const [value, setValue] = useState(initialQuery);
  const [error, setError] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const debounced = useDebounce(value, 300);

  useEffect(() => setValue(initialQuery), [initialQuery]);

  // Press "/" anywhere on the site (outside a text box) to jump to search.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return;
      e.preventDefault();
      document.getElementById('landline-search')?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const text = debounced.trim().replace(/\s+/g, ' ');
    const isText = HAS_LETTER.test(text);
    const q = isText ? text : normalizeDigits(text);
    const ok = isText ? q.length >= 2 && q.length <= 60 : /^\d{2,15}$/.test(q);
    // Nothing to suggest for the text the page opened with.
    if (!ok || debounced === initialQuery) {
      setSuggestions([]);
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    publicApi
      .suggest(q, ctrl.signal)
      .then((r) => {
        setSuggestions(r.suggestions);
        setActive(-1);
      })
      .catch(() => !ctrl.signal.aborted && setSuggestions([]))
      .finally(() => !ctrl.signal.aborted && setLoading(false));
    return () => ctrl.abort();
  }, [debounced, initialQuery]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const go = (q: string) => {
    const text = q.trim().replace(/\s+/g, ' ');
    if (HAS_LETTER.test(text)) {
      // Name search: office, department, location or division
      if (text.length < 3) return setError('Enter at least 3 characters to search by name.');
      if (text.length > 60) return setError('Search text can be at most 60 characters.');
      setError('');
      setOpen(false);
      return router.push(`/search?q=${encodeURIComponent(text)}`);
    }
    const digits = normalizeDigits(q);
    if (!digits) return setError('Enter a landline number or office name to search.');
    if (!/^\d+$/.test(digits)) return setError('Landline numbers can only contain digits, spaces, dashes and brackets.');
    if (digits.length < 3) return setError('Enter at least 3 digits.');
    if (digits.length > 15) return setError('Landline numbers have at most 15 digits.');
    setError('');
    setOpen(false);
    router.push(`/search?q=${encodeURIComponent(digits)}`);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (open && active >= 0 && suggestions[active]) go(suggestions[active].landlineNumber);
    else go(value);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!open || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => (a + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (a <= 0 ? suggestions.length - 1 : a - 1));
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const showList = open && suggestions.length > 0;
  const big = size === 'lg';

  return (
    <div ref={wrapRef} className="relative w-full">
      <form onSubmit={onSubmit} role="search" className="relative">
        <label htmlFor="landline-search" className="sr-only">
          Landline number or office name
        </label>
        <Search className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-slate-400 ${big ? 'left-5 h-5 w-5' : 'left-4 h-4 w-4'}`} aria-hidden />
        <input
          id="landline-search"
          type="text"
          autoComplete="off"
          autoFocus={autoFocus}
          placeholder="Landline number or office name, e.g. 044-2536 1234"
          value={value}
          maxLength={60}
          onChange={(e) => {
            const v = e.target.value;
            if (!SEARCH_INPUT_PATTERN.test(v)) {
              setError('Use letters, digits, spaces and basic punctuation only.');
              return;
            }
            setError('');
            setValue(v);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? 'landline-search-error' : undefined}
          className={`w-full rounded-full border border-slate-300 bg-white text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-navy-500 focus:ring-4 focus:ring-navy-100 focus:outline-none ${
            big ? 'h-14 pr-36 pl-13 text-lg' : 'h-11 pr-28 pl-11 text-sm'
          }`}
        />
        <div className={`absolute top-1/2 flex -translate-y-1/2 items-center gap-2 ${big ? 'right-2' : 'right-1.5'}`}>
          {loading && <Loader2 className="h-4 w-4 animate-spin text-slate-400" aria-label="Loading suggestions" />}
          <button
            type="submit"
            className={`rounded-full bg-rail-600 font-semibold text-white hover:bg-rail-700 ${big ? 'h-10 px-6 text-sm' : 'h-8 px-4 text-sm'}`}
          >
            Search
          </button>
        </div>
      </form>

      {error && (
        <p id="landline-search-error" role="alert" className="mt-2 pl-5 text-sm text-red-600">
          {error}
        </p>
      )}

      {showList && (
        <ul id={listId} role="listbox" className="absolute z-20 mt-2 w-full overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-left shadow-lg">
          {suggestions.map((s, i) => (
            <li
              key={s.landlineNumber}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                go(s.landlineNumber);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center gap-3 px-4 py-2.5 ${i === active ? 'bg-navy-50' : ''}`}
            >
              <Phone className="h-4 w-4 shrink-0 text-navy-500" aria-hidden />
              <span className="font-mono text-sm font-semibold text-navy-900">{s.landlineNumber}</span>
              <span className="truncate text-sm text-slate-500">
                {s.officeName} · {s.railwayDivision}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
