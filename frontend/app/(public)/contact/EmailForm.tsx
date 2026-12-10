'use client';

import { useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { SelectField, TextArea, TextField } from '@/components/ui/Field';

const SUBJECTS = ['General enquiry', 'Landline directory correction', 'Jack & Jill School admissions', 'E-World / Career World', 'Other welfare enquiry'];

/** Builds a mailto: link — nothing is stored or sent by this website. */
export function EmailForm({ to }: { to: string }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.name = 'Enter your name.';
    if (!subject) errs.subject = 'Choose a subject.';
    if (message.trim().length < 10) errs.message = 'Write at least 10 characters.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const body = `${message.trim()}\n\n— ${name.trim()}${phone.trim() ? `\nPhone: ${phone.trim()}` : ''}`;
    window.location.href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Full name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} error={errors.name} autoComplete="name" />
        <TextField label="Phone (optional)" type="tel" maxLength={16} value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
      </div>
      <SelectField label="Subject" required value={subject} onChange={(e) => setSubject(e.target.value)} error={errors.subject}>
        <option value="">Select a subject…</option>
        {SUBJECTS.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </SelectField>
      <TextArea label="Message" required rows={5} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} error={errors.message} />
      <div className="flex justify-end">
        <Button type="submit" size="lg">
          <Send className="h-4 w-4" aria-hidden /> Open in email app
        </Button>
      </div>
    </form>
  );
}
