'use client';

import { Star } from 'lucide-react';
import { toggleSaved, useSavedNumbers, type SavedNumber } from '@/services/savedNumbers';
import { useToast } from '@/components/ui/Toast';

export function SaveButton({ item, compact = false }: { item: Omit<SavedNumber, 'savedAt'>; compact?: boolean }) {
  const saved = useSavedNumbers().some((s) => s.landlineNumber === item.landlineNumber);
  const toast = useToast();
  const label = saved ? `Remove ${item.landlineNumber} from saved numbers` : `Save ${item.landlineNumber}`;
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={label}
      title={label}
      onClick={() => {
        const now = toggleSaved(item);
        toast.success(now ? `Saved ${item.landlineNumber} — find it under My numbers` : `Removed ${item.landlineNumber}`);
      }}
      className={
        compact
          ? 'rounded-full p-1.5 text-slate-400 hover:bg-amber-50 hover:text-amber-500'
          : 'inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-amber-300 hover:bg-amber-50'
      }
    >
      <Star className={`h-3.5 w-3.5 ${saved ? 'fill-amber-400 text-amber-400' : ''}`} aria-hidden />
      {!compact && (saved ? 'Saved' : 'Save')}
    </button>
  );
}
