import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { useStore } from '../../state/store.tsx';
import { useUi } from '../../state/ui.tsx';
import { PAYMENT_FOR_ACCOUNT } from '../../data/accounts.ts';
import { CURRENCY_SYMBOL, type Transaction, type TxType } from '../../data/types.ts';
import { createCategorizer, frequentTransactions, type FrequentTransaction } from '../../lib/categorize.ts';
import { formatKurus, kurusToInput, parseToKurus } from '../../lib/money.ts';
import { monthOf, todayStr } from '../../lib/date.ts';
import { Modal } from '../ui/Modal.tsx';
import { Button, Field, Segmented, cx } from '../ui/primitives.tsx';
import { iconFor } from '../ui/icons.ts';

interface Errors {
  amount?: string;
  rate?: string;
  category?: string;
  date?: string;
}

export function TransactionModal() {
  const { txModal, closeTransactionModal, notify, setMonth } = useUi();
  const store = useStore();
  const editing: Transaction | null = txModal !== 'new' && txModal !== null ? txModal : null;

  const [type, setType] = useState<TxType>(editing?.type ?? 'expense');
  const [amount, setAmount] = useState(editing ? kurusToInput(editing.foreignMinor ?? editing.amountKurus) : '');
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? '');
  const [accountId, setAccountId] = useState(editing?.accountId ?? store.data.accounts[0].id);
  const [rate, setRate] = useState(() =>
    editing?.foreignMinor ? String(Math.round((editing.amountKurus / editing.foreignMinor) * 10000) / 10000).replace('.', ',') : ''
  );
  const categoryTouched = useRef(editing !== null);
  const [date, setDate] = useState(editing?.date ?? todayStr());
  const [note, setNote] = useState(editing?.note ?? '');
  const [recurring, setRecurring] = useState(editing?.recurring ?? false);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);

  const categories = store.data.categories.filter((c) => c.type === type);
  const accounts = store.data.accounts;
  const account = accounts.find((a) => a.id === accountId) ?? accounts[0];
  const currency = account.currency;
  const foreign = currency !== 'TRY';
  const rateValue = Number(rate.replace(',', '.'));
  const minor = parseToKurus(amount);
  const tryPreview = foreign && Number.isFinite(minor) && rateValue > 0 ? Math.round(minor * rateValue) : null;

  const guess = useMemo(() => createCategorizer(store.data.transactions, store.data.categories), [store.data.transactions, store.data.categories]);
  const frequent = useMemo(() => (editing ? [] : frequentTransactions(store.data.transactions, 5)), [store.data.transactions, editing]);

  const changeType = (next: TxType) => {
    setType(next);
    setCategoryId('');
    categoryTouched.current = false;
    const g = note ? guess(note, next) : null;
    if (g) setCategoryId(g);
  };

  const changeNote = (value: string) => {
    setNote(value);
    if (categoryTouched.current) return;
    const g = guess(value, type);
    if (g) setCategoryId(g);
  };

  const changeAccount = (id: string) => {
    setAccountId(id);
    const next = accounts.find((a) => a.id === id);
    if (next && next.currency !== 'TRY' && !rate) setRate(String(store.data.settings.rates[next.currency]).replace('.', ','));
    if (next && next.currency === 'TRY') setRate('');
  };

  const applyFrequent = (f: FrequentTransaction) => {
    setType(f.type);
    setNote(f.note);
    setCategoryId(f.categoryId);
    setAmount(kurusToInput(f.amountKurus));
    if (accounts.some((a) => a.id === f.accountId)) changeAccount(f.accountId);
    categoryTouched.current = true;
    setErrors({});
    document.getElementById('tx-amount')?.focus();
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (submitting.current) return;
    const kurus = parseToKurus(amount);
    const next: Errors = {};
    if (!Number.isFinite(kurus) || kurus <= 0) next.amount = 'Tutar 0’dan büyük olmalı.';
    if (foreign && !(rateValue > 0 && rateValue < 1e6)) next.rate = 'Geçerli bir kur girin.';
    if (!categoryId) next.category = 'Bir kategori seçin.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) next.date = 'Geçerli bir tarih girin.';
    setErrors(next);
    if (Object.keys(next).length > 0) {
      const first = next.amount ? 'tx-amount' : next.rate ? 'tx-rate' : next.category ? 'tx-category' : 'tx-date';
      document.getElementById(first)?.focus();
      return;
    }
    submitting.current = true;
    setBusy(true);
    const input = {
      type, categoryId, date, accountId: account.id, note: note.trim(), recurring,
      // The payment method follows the account; an untouched account keeps what the transaction had.
      paymentMethod: editing && editing.accountId === account.id ? editing.paymentMethod : PAYMENT_FOR_ACCOUNT[account.type],
      amountKurus: foreign ? Math.round(kurus * rateValue) : kurus,
      foreignMinor: foreign ? kurus : undefined,
    };
    if (editing) {
      store.updateTransaction(editing.id, input);
      notify('İşlem güncellendi.');
    } else {
      store.addTransaction(input);
      notify('İşlem eklendi.');
    }
    setMonth(monthOf(date));
    closeTransactionModal();
  };

  const onDelete = () => {
    if (!editing) return;
    const removed = store.deleteTransactions([editing.id]);
    closeTransactionModal();
    notify('İşlem silindi.', { action: { label: 'Geri al', run: () => store.restoreTransactions(removed) } });
  };

  return (
    <Modal
      title={editing ? 'İşlemi Düzenle' : 'İşlem Ekle'}
      onClose={closeTransactionModal}
      footer={
        <>
          {editing && <Button variant="danger" icon={Trash2} onClick={onDelete}>Sil</Button>}
          <span className="flex-1" />
          <Button onClick={closeTransactionModal}>Vazgeç</Button>
          <Button variant="primary" type="submit" form="tx-form" disabled={busy}>{editing ? 'Kaydet' : 'Ekle'}</Button>
        </>
      }
    >
      <form id="tx-form" onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <Segmented
          full
          label="İşlem türü"
          value={type}
          onChange={changeType}
          options={[{ value: 'expense', label: 'Gider' }, { value: 'income', label: 'Gelir' }]}
        />

        {frequent.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-muted">Sık kullanılanlar</span>
            <div className="flex flex-wrap gap-2">
              {frequent.map((f) => (
                <button
                  key={`${f.type}|${f.note}|${f.categoryId}`}
                  type="button"
                  onClick={() => applyFrequent(f)}
                  className="inline-flex h-8 max-w-full items-center gap-2 rounded-full border border-line px-3 text-xs font-medium text-muted transition-colors duration-150 hover:bg-subtle hover:text-ink"
                >
                  <span className="truncate">{f.note}</span>
                  <span className="tnum shrink-0 text-ink">{formatKurus(f.amountKurus)}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <Field label="Tutar" htmlFor="tx-amount" error={errors.amount}>
          <div className={cx('flex h-14 items-center gap-2 rounded-ctl border bg-card px-3 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary', errors.amount ? 'border-expense' : 'border-line')}>
            <span aria-hidden="true" className="text-2xl text-muted">{CURRENCY_SYMBOL[currency]}</span>
            <input
              id="tx-amount"
              data-autofocus
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-invalid={Boolean(errors.amount)}
              aria-describedby={errors.amount ? 'tx-amount-error' : undefined}
              className="tnum h-full min-w-0 flex-1 border-0 bg-transparent text-2xl font-bold outline-none"
            />
          </div>
        </Field>

        {foreign && (
          <Field
            label={`Kur (1 ${currency} = ? ₺)`}
            htmlFor="tx-rate"
            error={errors.rate}
            hint={tryPreview !== null ? `Raporlarda ${formatKurus(tryPreview)} olarak sayılır.` : undefined}
          >
            <input
              id="tx-rate"
              inputMode="decimal"
              autoComplete="off"
              className="field-ctl tnum"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              aria-invalid={Boolean(errors.rate)}
              aria-describedby={errors.rate ? 'tx-rate-error' : undefined}
            />
          </Field>
        )}

        <div className="flex flex-col gap-2">
          <span id="tx-category-label" className="text-xs font-medium text-muted">Kategori</span>
          <div id="tx-category" role="radiogroup" aria-labelledby="tx-category-label" className="grid grid-cols-3 gap-2" tabIndex={-1}>
            {categories.map((c) => {
              const Icon = iconFor(c.icon);
              const on = categoryId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    categoryTouched.current = true;
                    setCategoryId(c.id);
                  }}
                  className={cx(
                    'flex h-16 flex-col items-center justify-center gap-1 rounded-ctl border px-1 text-xs font-medium transition-colors duration-150',
                    on ? 'border-primary bg-subtle text-ink' : 'border-line text-muted hover:bg-subtle hover:text-ink'
                  )}
                >
                  <Icon size={18} aria-hidden="true" style={{ color: c.color }} />
                  <span className="w-full truncate text-center">{c.name}</span>
                </button>
              );
            })}
          </div>
          {errors.category && <p role="alert" className="text-xs font-medium text-expense">{errors.category}</p>}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Tarih" htmlFor="tx-date" error={errors.date}>
            <input id="tx-date" type="date" className="field-ctl" value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={Boolean(errors.date)} aria-describedby={errors.date ? 'tx-date-error' : undefined} />
          </Field>
          <Field label="Hesap" htmlFor="tx-account">
            <select id="tx-account" className="field-ctl" value={account.id} onChange={(e) => changeAccount(e.target.value)} disabled={accounts.length === 1}>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}{a.currency !== 'TRY' ? ` (${a.currency})` : ''}</option>)}
            </select>
          </Field>
        </div>

        <Field label="Not" htmlFor="tx-note">
          <input id="tx-note" className="field-ctl" maxLength={120} value={note} onChange={(e) => changeNote(e.target.value)} placeholder="İsteğe bağlı" />
        </Field>

        <label className="flex cursor-pointer items-start gap-3 rounded-ctl border border-line p-3">
          <input type="checkbox" checked={recurring} onChange={(e) => setRecurring(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
          <span>
            <span className="block font-medium">Her ay tekrarla</span>
            <span className="block text-xs text-muted">Sonraki aylarda aynı işlem otomatik eklenir.</span>
          </span>
        </label>
      </form>
    </Modal>
  );
}
