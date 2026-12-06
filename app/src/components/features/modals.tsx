import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Category, Goal } from '../../data/types.ts';
import { useStore } from '../../state/store.tsx';
import { useUi } from '../../state/ui.tsx';
import { formatKurus, kurusToInput, parseToKurus } from '../../lib/money.ts';
import { addDays, todayStr } from '../../lib/date.ts';
import { Modal } from '../ui/Modal.tsx';
import { Button, Field } from '../ui/primitives.tsx';

const FORM_ID = 'simple-form';

export function FormModal({ title, submitLabel, onClose, onSubmit, children, width = 440 }: {
  title: string;
  submitLabel: string;
  onClose: () => void;
  onSubmit: () => void;
  children: ReactNode;
  width?: number;
}) {
  const busy = useRef(false);
  const handle = (e: FormEvent) => {
    e.preventDefault();
    if (busy.current) return;
    busy.current = true;
    onSubmit();
    busy.current = false;
  };
  return (
    <Modal
      title={title}
      onClose={onClose}
      width={width}
      footer={
        <>
          <span className="flex-1" />
          <Button onClick={onClose}>Vazgeç</Button>
          <Button variant="primary" type="submit" form={FORM_ID}>{submitLabel}</Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={handle} noValidate className="flex flex-col gap-4">{children}</form>
    </Modal>
  );
}

export function AmountInput({ id, label, value, onChange, error, autoFocus, hint }: {
  id: string; label: string; value: string; onChange: (v: string) => void; error?: string; autoFocus?: boolean; hint?: string;
}) {
  return (
    <Field label={label} htmlFor={id} error={error} hint={hint}>
      <input
        id={id}
        data-autofocus={autoFocus ? '' : undefined}
        inputMode="decimal"
        autoComplete="off"
        placeholder="0,00"
        className="field-ctl tnum"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
    </Field>
  );
}

export function GoalModal({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const store = useStore();
  const { notify } = useUi();
  const [name, setName] = useState(goal?.name ?? '');
  const [target, setTarget] = useState(goal ? kurusToInput(goal.targetKurus) : '');
  const [saved, setSaved] = useState(goal ? kurusToInput(goal.savedKurus) : '');
  const [date, setDate] = useState(goal?.targetDate ?? addDays(todayStr(), 180));
  const [errors, setErrors] = useState<{ name?: string; target?: string; saved?: string; date?: string }>({});

  const submit = () => {
    const t = parseToKurus(target);
    const s = saved.trim() === '' ? 0 : parseToKurus(saved);
    const next: typeof errors = {};
    if (!name.trim()) next.name = 'Hedefe bir ad verin.';
    if (!Number.isFinite(t) || t <= 0) next.target = 'Hedef tutar 0’dan büyük olmalı.';
    if (!Number.isFinite(s) || s < 0) next.saved = 'Biriken tutar geçerli değil.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) next.date = 'Geçerli bir tarih girin.';
    setErrors(next);
    if (Object.keys(next).length) return;
    const input = { name: name.trim(), targetKurus: t, savedKurus: s, targetDate: date };
    if (goal) store.updateGoal(goal.id, input);
    else store.addGoal(input);
    notify(goal ? 'Hedef güncellendi.' : 'Hedef eklendi.');
    onClose();
  };

  return (
    <FormModal title={goal ? 'Hedefi Düzenle' : 'Yeni Hedef'} submitLabel={goal ? 'Kaydet' : 'Ekle'} onClose={onClose} onSubmit={submit}>
      <Field label="Hedef adı" htmlFor="goal-name" error={errors.name}>
        <input id="goal-name" data-autofocus className="field-ctl" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'goal-name-error' : undefined} />
      </Field>
      <AmountInput id="goal-target" label="Hedef tutar" value={target} onChange={setTarget} error={errors.target} />
      <AmountInput id="goal-saved" label="Şimdiye kadar biriken" value={saved} onChange={setSaved} error={errors.saved} />
      <Field label="Hedef tarih" htmlFor="goal-date" error={errors.date}>
        <input id="goal-date" type="date" className="field-ctl" value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={Boolean(errors.date)} aria-describedby={errors.date ? 'goal-date-error' : undefined} />
      </Field>
    </FormModal>
  );
}

export function AddToGoalModal({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const store = useStore();
  const { notify } = useUi();
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string>();

  const submit = () => {
    const k = parseToKurus(amount);
    if (!Number.isFinite(k) || k <= 0) return setError('Tutar 0’dan büyük olmalı.');
    store.addToGoal(goal.id, k);
    notify(`${goal.name} hedefine ${formatKurus(k)} eklendi.`);
    onClose();
  };

  return (
    <FormModal title={`${goal.name}: Para Ekle`} submitLabel="Ekle" onClose={onClose} onSubmit={submit}>
      <AmountInput id="goal-add" label="Eklenecek tutar" value={amount} onChange={setAmount} error={error} autoFocus hint={`Kalan: ${formatKurus(Math.max(0, goal.targetKurus - goal.savedKurus))}`} />
    </FormModal>
  );
}

export function UpcomingModal({ onClose }: { onClose: () => void }) {
  const store = useStore();
  const { notify } = useUi();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(addDays(todayStr(), 7));
  const [errors, setErrors] = useState<{ name?: string; amount?: string; date?: string }>({});

  const submit = () => {
    const k = parseToKurus(amount);
    const next: typeof errors = {};
    if (!name.trim()) next.name = 'Ödemenin adını girin.';
    if (!Number.isFinite(k) || k <= 0) next.amount = 'Tutar 0’dan büyük olmalı.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) next.date = 'Geçerli bir tarih girin.';
    setErrors(next);
    if (Object.keys(next).length) return;
    store.addUpcoming({ name: name.trim(), amountKurus: k, dueDate: date });
    notify('Ödeme eklendi.');
    onClose();
  };

  return (
    <FormModal title="Yaklaşan Ödeme Ekle" submitLabel="Ekle" onClose={onClose} onSubmit={submit}>
      <Field label="Ödeme adı" htmlFor="up-name" error={errors.name}>
        <input id="up-name" data-autofocus className="field-ctl" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'up-name-error' : undefined} />
      </Field>
      <AmountInput id="up-amount" label="Tutar" value={amount} onChange={setAmount} error={errors.amount} />
      <Field label="Son ödeme tarihi" htmlFor="up-date" error={errors.date}>
        <input id="up-date" type="date" className="field-ctl" value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={Boolean(errors.date)} aria-describedby={errors.date ? 'up-date-error' : undefined} />
      </Field>
    </FormModal>
  );
}

export function LimitModal({ category, month, current, onClose }: { category: Category; month: string; current: number; onClose: () => void }) {
  const store = useStore();
  const { notify } = useUi();
  const [amount, setAmount] = useState(current > 0 ? kurusToInput(current) : '');
  const [error, setError] = useState<string>();

  const submit = () => {
    const k = amount.trim() === '' ? 0 : parseToKurus(amount);
    if (!Number.isFinite(k) || k < 0) return setError('Geçerli bir tutar girin.');
    store.setBudget(month, category.id, k);
    notify(k === 0 ? `${category.name} limiti kaldırıldı.` : `${category.name} limiti kaydedildi.`);
    onClose();
  };

  return (
    <FormModal title={`${category.name} Limiti`} submitLabel="Kaydet" onClose={onClose} onSubmit={submit}>
      <AmountInput id="limit-amount" label="Aylık limit" value={amount} onChange={setAmount} error={error} autoFocus hint="Boş bırakırsanız limit kaldırılır." />
    </FormModal>
  );
}
