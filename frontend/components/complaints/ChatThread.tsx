'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Lock, Paperclip, Send, X } from 'lucide-react';
import { formatDateTime } from '@/services/constants';

export interface ChatItem {
  id: string;
  mine: boolean;
  who: string;
  body: string;
  at: string;
  internal?: boolean;
  attachment?: ReactNode;
}

/** Shared chat thread + composer used by the citizen tracker and the admin complaint page. */
export function ChatThread({
  items,
  onSend,
  disabledReason,
  allowInternal = false,
  placeholder = 'Write a message…',
}: {
  items: ChatItem[];
  onSend: (body: string, file: File | null, internal: boolean) => Promise<boolean>;
  disabledReason?: string;
  allowInternal?: boolean;
  placeholder?: string;
}) {
  const [body, setBody] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [internal, setInternal] = useState(false);
  const [busy, setBusy] = useState(false);
  const thread = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Scroll the thread itself, never the page.
  useEffect(() => {
    thread.current?.scrollTo({ top: thread.current.scrollHeight });
  }, [items.length]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim() || busy) return;
    setBusy(true);
    const ok = await onSend(body.trim(), file, internal);
    setBusy(false);
    if (ok) {
      setBody('');
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div>
      <div ref={thread} className="max-h-96 space-y-3 overflow-y-auto px-5 py-4" aria-live="polite">
        {items.length === 0 && <p className="py-6 text-center text-sm text-slate-500">No messages yet.</p>}
        {items.map((m) => (
          <div key={m.id} className={`flex ${m.mine ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                m.internal ? 'border border-amber-200 bg-amber-50 text-amber-950' : m.mine ? 'bg-navy-800 text-white' : 'bg-slate-100 text-slate-900'
              }`}
            >
              <p className={`text-[11px] font-semibold ${m.mine && !m.internal ? 'text-navy-100' : 'text-slate-500'}`}>
                {m.internal && <Lock className="mr-1 inline h-3 w-3" aria-hidden />}
                {m.who}
                {m.internal ? ' · internal note' : ''} · {formatDateTime(m.at)}
              </p>
              <p className="mt-0.5 whitespace-pre-line">{m.body}</p>
              {m.attachment && <div className="mt-1.5 text-xs">{m.attachment}</div>}
            </div>
          </div>
        ))}
      </div>
      {disabledReason ? (
        <p className="border-t border-slate-100 px-5 py-3 text-sm text-slate-500">{disabledReason}</p>
      ) : (
        <form onSubmit={submit} className="space-y-2 border-t border-slate-100 px-5 py-3">
          <label htmlFor="chat-body" className="sr-only">Message</label>
          <textarea
            id="chat-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={1000}
            rows={2}
            placeholder={placeholder}
            className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-500 focus:ring-2 focus:ring-navy-200 focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <Paperclip className="h-3.5 w-3.5" aria-hidden /> {file ? 'Change file' : 'Attach photo / PDF'}
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,application/pdf" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </label>
            {file && (
              <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                {file.name}
                <button type="button" onClick={() => { setFile(null); if (fileRef.current) fileRef.current.value = ''; }} aria-label="Remove attachment" className="text-slate-400 hover:text-red-600">
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
            {allowInternal && (
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
                Internal note (not sent to citizen)
              </label>
            )}
            <button
              type="submit"
              disabled={busy || !body.trim()}
              className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-navy-800 px-4 py-1.5 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" aria-hidden /> {internal ? 'Add note' : 'Send'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
