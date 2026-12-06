import { useState } from 'react';
import { ArrowLeftRight, Banknote, CreditCard, Landmark, Pencil, PiggyBank, Plus, Trash2, Wallet, type LucideIcon } from 'lucide-react';
import { useStore } from '../state/store.tsx';
import { useUi } from '../state/ui.tsx';
import { accountBalance, netWorthKurus, rateOf, toKurus } from '../data/accounts.ts';
import {
  ACCOUNT_TYPE_LABELS, CURRENCIES, CURRENCY_SYMBOL, type Account, type AccountType, type Currency, type Transfer,
} from '../data/types.ts';
import { formatKurus, formatMoney, kurusToInput, parseSignedToKurus, parseToKurus } from '../lib/money.ts';
import { shortDate, todayStr } from '../lib/date.ts';
import { Button, Card, CardHeader, EmptyState, Field, IconButton, cx } from '../components/ui/primitives.tsx';
import { ConfirmDialog } from '../components/ui/Modal.tsx';
import { AmountInput, FormModal } from '../components/features/modals.tsx';

const TYPE_ICON: Record<AccountType, LucideIcon> = { cash: Banknote, bank: Landmark, card: CreditCard, savings: PiggyBank };

function AccountModal({ account, onClose }: { account?: Account; onClose: () => void }) {
  const store = useStore();
  const { notify } = useUi();
  const [name, setName] = useState(account?.name ?? '');
  const [type, setType] = useState<AccountType>(account?.type ?? 'bank');
  const [currency, setCurrency] = useState<Currency>(account?.currency ?? 'TRY');
  const [opening, setOpening] = useState(account ? kurusToInput(account.openingMinor) : '');
  const [errors, setErrors] = useState<{ name?: string; opening?: string }>({});

  const submit = () => {
    const next: typeof errors = {};
    const minor = parseSignedToKurus(opening);
    if (!name.trim()) next.name = 'Hesaba bir ad verin.';
    if (!Number.isFinite(minor)) next.opening = 'Başlangıç bakiyesi geçerli değil.';
    setErrors(next);
    if (Object.keys(next).length) return;
    const input = { name: name.trim(), type, currency, openingMinor: minor };
    if (account) {
      const err = store.updateAccount(account.id, input);
      if (err) return setErrors({ name: err });
      notify('Hesap güncellendi.');
    } else {
      store.addAccount(input);
      notify('Hesap eklendi.');
    }
    onClose();
  };

  return (
    <FormModal title={account ? 'Hesabı Düzenle' : 'Yeni Hesap'} submitLabel={account ? 'Kaydet' : 'Ekle'} onClose={onClose} onSubmit={submit}>
      <Field label="Hesap adı" htmlFor="acc-name" error={errors.name}>
        <input id="acc-name" data-autofocus className="field-ctl" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'acc-name-error' : undefined} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Tür" htmlFor="acc-type">
          <select id="acc-type" className="field-ctl" value={type} onChange={(e) => setType(e.target.value as AccountType)}>
            {(Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]).map((k) => <option key={k} value={k}>{ACCOUNT_TYPE_LABELS[k]}</option>)}
          </select>
        </Field>
        <Field label="Para birimi" htmlFor="acc-currency">
          <select id="acc-currency" className="field-ctl" value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
            {CURRENCIES.map((c) => <option key={c} value={c}>{c} ({CURRENCY_SYMBOL[c]})</option>)}
          </select>
        </Field>
      </div>
      <AmountInput id="acc-opening" label="Başlangıç bakiyesi" value={opening} onChange={setOpening} error={errors.opening} hint="Kart borcu için eksi değer girin (ör. -2500)." />
    </FormModal>
  );
}

function TransferModal({ onClose }: { onClose: () => void }) {
  const store = useStore();
  const { notify } = useUi();
  const { accounts, settings } = store.data;
  const [fromId, setFromId] = useState(accounts[0].id);
  const [toId, setToId] = useState(accounts[1]?.id ?? accounts[0].id);
  const [amount, setAmount] = useState('');
  const [received, setReceived] = useState('');
  const [date, setDate] = useState(todayStr());
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ to?: string; amount?: string; received?: string }>({});

  const from = accounts.find((a) => a.id === fromId) ?? accounts[0];
  const to = accounts.find((a) => a.id === toId) ?? accounts[0];
  const cross = from.currency !== to.currency;
  const fromMinor = parseToKurus(amount);
  const suggested = cross && Number.isFinite(fromMinor) && fromMinor > 0
    ? Math.round(toKurus(fromMinor, from.currency, settings.rates) / rateOf(settings.rates, to.currency))
    : null;

  const submit = () => {
    const next: typeof errors = {};
    if (fromId === toId) next.to = 'Kaynak ve hedef hesap farklı olmalı.';
    if (!Number.isFinite(fromMinor) || fromMinor <= 0) next.amount = 'Tutar 0’dan büyük olmalı.';
    let toMinor = fromMinor;
    if (cross) {
      toMinor = received.trim() === '' ? (suggested ?? NaN) : parseToKurus(received);
      if (!Number.isFinite(toMinor) || toMinor <= 0) next.received = 'Karşı hesaba geçen tutarı girin.';
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    store.addTransfer({ date, fromId, toId, fromMinor, toMinor, note: note.trim() });
    notify(`${from.name} → ${to.name}: ${formatMoney(fromMinor, from.currency)} aktarıldı.`);
    onClose();
  };

  const select = (id: string, label: string, value: string, set: (v: string) => void, error?: string) => (
    <Field label={label} htmlFor={id} error={error}>
      <select id={id} className="field-ctl" value={value} onChange={(e) => set(e.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined}>
        {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
      </select>
    </Field>
  );

  return (
    <FormModal title="Hesaplar Arası Transfer" submitLabel="Aktar" onClose={onClose} onSubmit={submit}>
      <div className="grid grid-cols-2 gap-4">
        {select('tr-from', 'Kaynak hesap', fromId, setFromId)}
        {select('tr-to', 'Hedef hesap', toId, setToId, errors.to)}
      </div>
      <AmountInput id="tr-amount" label={`Tutar (${from.currency})`} value={amount} onChange={setAmount} error={errors.amount} autoFocus />
      {cross && (
        <AmountInput
          id="tr-received"
          label={`Karşı hesaba geçen (${to.currency})`}
          value={received}
          onChange={setReceived}
          error={errors.received}
          hint={suggested !== null ? `Boş bırakırsanız kurlara göre ${formatMoney(suggested, to.currency)} yazılır.` : 'Kurlara göre hesaplanır; isterseniz kendiniz girin.'}
        />
      )}
      <div className="grid grid-cols-2 gap-4">
        <Field label="Tarih" htmlFor="tr-date">
          <input id="tr-date" type="date" className="field-ctl" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Not" htmlFor="tr-note">
          <input id="tr-note" className="field-ctl" maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} placeholder="İsteğe bağlı" />
        </Field>
      </div>
    </FormModal>
  );
}

function RatesCard() {
  const store = useStore();
  const { notify } = useUi();
  const { rates } = store.data.settings;
  const [values, setValues] = useState({ USD: String(rates.USD).replace('.', ','), EUR: String(rates.EUR).replace('.', ',') });
  const [error, setError] = useState<string>();

  const save = () => {
    const usd = Number(values.USD.replace(',', '.'));
    const eur = Number(values.EUR.replace(',', '.'));
    if (!(usd > 0 && usd < 1e6) || !(eur > 0 && eur < 1e6)) return setError('Kurlar 0’dan büyük bir sayı olmalı.');
    setError(undefined);
    store.setRate('USD', usd);
    store.setRate('EUR', eur);
    notify('Kurlar güncellendi.');
  };

  return (
    <Card className="h-full" aria-labelledby="rates-title">
      <CardHeader id="rates-title" title="Döviz Kurları" />
      <p className="mb-3 text-xs text-muted">Kurlar elle girilir; uygulama internetten veri çekmez. Döviz hesaplarının toplama katkısı bu kurlarla hesaplanır.</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="1 USD = ? ₺" htmlFor="rate-usd">
          <input id="rate-usd" inputMode="decimal" className="field-ctl tnum" value={values.USD} onChange={(e) => setValues({ ...values, USD: e.target.value })} />
        </Field>
        <Field label="1 EUR = ? ₺" htmlFor="rate-eur">
          <input id="rate-eur" inputMode="decimal" className="field-ctl tnum" value={values.EUR} onChange={(e) => setValues({ ...values, EUR: e.target.value })} />
        </Field>
      </div>
      {error && <p role="alert" className="mt-2 text-xs font-medium text-expense">{error}</p>}
      <Button variant="primary" className="mt-3" onClick={save}>Kurları kaydet</Button>
    </Card>
  );
}

export default function Accounts() {
  const store = useStore();
  const { notify } = useUi();
  const { data } = store;
  const [editing, setEditing] = useState<Account | 'new' | null>(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [deleting, setDeleting] = useState<Account | null>(null);

  const total = netWorthKurus(data);
  const hasForeign = data.accounts.some((a) => a.currency !== 'TRY');
  const nameOf = (id: string) => data.accounts.find((a) => a.id === id)?.name ?? 'Silinmiş hesap';
  const currencyOf = (id: string): Currency => data.accounts.find((a) => a.id === id)?.currency ?? 'TRY';
  const transfers = [...data.transfers].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);

  const removeTransfer = (t: Transfer) => {
    const removed = store.deleteTransfer(t.id);
    notify('Transfer silindi.', { action: { label: 'Geri al', run: () => removed && store.restoreTransfer(removed) } });
  };

  const confirmDelete = () => {
    if (!deleting) return;
    const err = store.deleteAccount(deleting.id);
    if (err) notify(err, { kind: 'error' });
    else notify('Hesap silindi.');
    setDeleting(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Card className="!p-4">
          <p className="text-xs text-muted">Toplam Varlık{hasForeign ? ' (kurlarınızla ₺)' : ''}</p>
          <p className={cx('tnum mt-1 text-[28px] font-bold', total < 0 && 'text-expense')}>{total < 0 ? '−' : ''}{formatKurus(Math.abs(total))}</p>
        </Card>
        <div className="flex flex-wrap gap-2">
          <Button icon={ArrowLeftRight} onClick={() => setTransferOpen(true)} disabled={data.accounts.length < 2}>Transfer</Button>
          <Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>Hesap Ekle</Button>
        </div>
      </div>

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {data.accounts.map((a) => {
          const bal = accountBalance(a, data.transactions, data.transfers);
          const Icon = TYPE_ICON[a.type] ?? Wallet;
          return (
            <li key={a.id}>
              <Card className="flex h-full flex-col gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-ctl bg-subtle text-primary"><Icon size={18} aria-hidden="true" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{a.name}</p>
                    <p className="text-xs text-muted">{ACCOUNT_TYPE_LABELS[a.type]} · {a.currency}</p>
                  </div>
                  <IconButton icon={Pencil} label={`${a.name} hesabını düzenle`} className="h-8 w-8" onClick={() => setEditing(a)} />
                  <IconButton icon={Trash2} label={`${a.name} hesabını sil`} className="h-8 w-8" onClick={() => setDeleting(a)} disabled={data.accounts.length <= 1} />
                </div>
                <div>
                  <p className={cx('tnum text-2xl font-bold', bal < 0 && 'text-expense')}>{bal < 0 ? '−' : ''}{formatMoney(Math.abs(bal), a.currency)}</p>
                  {a.currency !== 'TRY' && (
                    <p className="tnum text-xs text-muted">≈ {formatKurus(toKurus(bal, a.currency, data.settings.rates))}</p>
                  )}
                </div>
              </Card>
            </li>
          );
        })}
      </ul>

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 min-w-0 lg:col-span-8">
          <Card className="h-full" aria-labelledby="transfers-title">
            <CardHeader id="transfers-title" title="Son Transferler" />
            {transfers.length === 0 ? (
              <EmptyState icon={ArrowLeftRight} title="Henüz transfer yok" text="Hesaplar arası para hareketleri burada görünür. Gelir ya da gider sayılmaz." />
            ) : (
              <ul>
                {transfers.map((t) => (
                  <li key={t.id} className="flex min-h-12 items-center gap-3 border-b border-line py-2 last:border-0">
                    <span className="w-24 shrink-0 text-muted">{shortDate(t.date)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{nameOf(t.fromId)} → {nameOf(t.toId)}</span>
                      {t.note && <span className="block truncate text-xs text-muted">{t.note}</span>}
                    </span>
                    <span className="tnum shrink-0 text-right font-semibold">
                      {formatMoney(t.fromMinor, currencyOf(t.fromId))}
                      {currencyOf(t.fromId) !== currencyOf(t.toId) && <span className="block text-xs font-normal text-muted">{formatMoney(t.toMinor, currencyOf(t.toId))}</span>}
                    </span>
                    <IconButton icon={Trash2} label="Transferi sil" className="h-8 w-8" onClick={() => removeTransfer(t)} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <div className="col-span-12 min-w-0 lg:col-span-4"><RatesCard /></div>
      </div>

      {editing && <AccountModal account={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {transferOpen && <TransferModal onClose={() => setTransferOpen(false)} />}
      {deleting && (
        <ConfirmDialog
          title="Hesabı sil"
          message={`${deleting.name} hesabı silinecek. Hesapta işlem ya da transfer varsa silinemez.`}
          confirmLabel="Sil"
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  );
}
