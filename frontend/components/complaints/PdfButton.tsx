'use client';

import { useState } from 'react';
import { FileDown } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { downloadPdf, errorMessage } from '@/services/api';

/** Downloads a complaint on the railway letterhead. `before` runs first, e.g. to open the complaint. */
export function PdfButton({ path, complaintNumber, before }: { path: string; complaintNumber: string; before?: () => Promise<unknown> }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      await before?.();
      await downloadPdf(path, `${complaintNumber}.pdf`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button variant="secondary" onClick={download} loading={busy}>
      {!busy && <FileDown className="h-4 w-4" aria-hidden />} Download PDF
    </Button>
  );
}
