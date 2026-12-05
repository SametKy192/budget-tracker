import { useRef, useState } from 'react';
import { X, Trash2, Repeat } from 'lucide-react';
import { CATEGORIES, iconNameFor } from './i18n.js';
import { CATEGORY_ICONS, colorFor, parseAmount, useDialog } from './ui.js';

export function CategoryIcon({ name, small = false }) {
  const Icon = CATEGORY_ICONS[iconNameFor(name)];
  return (
    <span className={`badge ${small ? 'sm' : ''}`} style={{ '--c': colorFor(name) }}>
      <Icon size={small ? 15 : 18} strokeWidth={2} aria-hidden="true" />
    </span>
  );
}

// Side drawer on desktop, bottom sheet on mobile. Used for adding and editing.
export default function TxPanel({ t, lang, currencySymbol, initial, onSave, onDelete, onClose, today }) {
  const editing = Boolean(initial?.id);
  const ref = useDialog(onClose);
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [form, setForm] = useState({
    type: initial?.type ?? 'expense',
    amount: initial?.amount != null ? String(initial.amount).replace('.', ',') : '',
    category: initial?.category ?? '',
    note: initial?.note ?? '',
    date: initial?.date ?? today,
    repeat: false,
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const chips = CATEGORIES.filter((c) => c.type === form.type);

  const submit = async (e) => {
    e.preventDefault();
    if (submitting.current) return;
    const amount = parseAmount(form.amount);
    const next = {};
    if (!Number.isFinite(amount) || amount <= 0) next.amount = t('errAmount');
    if (!form.category.trim()) next.category = t('errCategory');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date)) next.date = t('errDate');
    setErrors(next);
    if (Object.keys(next).length) {
      document.getElementById(`tx-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    submitting.current = true;
    setBusy(true);
    try {
      await onSave({ type: form.type, amount, category: form.category.trim(), note: form.note.trim(), date: form.date }, form.repeat && !editing);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  const err = (name) =>
    errors[name] ? (
      <p className="field-error" id={`err-${name}`} role="alert">{errors[name]}</p>
    ) : null;
  const aria = (name) => (errors[name] ? { 'aria-invalid': true, 'aria-describedby': `err-${name}` } : {});

  return (
    <>
      <div className="overlay" onClick={onClose} aria-hidden="true" />
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title" ref={ref}>
        <header className="drawer-head">
          <h2 id="drawer-title">{editing ? t('editTx') : t('addTx')}</h2>
          <button type="button" className="btn icon ghost" onClick={onClose} aria-label={t('close')}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <form className="drawer-body" onSubmit={submit} noValidate>
          <div className="seg full" role="radiogroup" aria-label={t('type')}>
            {['expense', 'income'].map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={form.type === k}
                className={`${form.type === k ? 'on' : ''} ${k}`}
                onClick={() => set({ type: k, category: '' })}
              >
                {t(k)}
              </button>
            ))}
          </div>

          <div className="field">
            <label htmlFor="tx-amount">{t('amount')}</label>
            <div className="money-input">
              <span aria-hidden="true">{currencySymbol}</span>
              <input
                id="tx-amount"
                data-autofocus
                inputMode="decimal"
                autoComplete="off"
                placeholder="0,00"
                value={form.amount}
                onChange={(e) => set({ amount: e.target.value })}
                {...aria('amount')}
              />
            </div>
            {err('amount')}
          </div>

          <fieldset className="field">
            <legend>{t('category')}</legend>
            <div className="chips">
              {chips.map((c) => {
                const label = c[lang];
                const Icon = CATEGORY_ICONS[c.icon];
                return (
                  <button
                    type="button"
                    key={c.tr}
                    className={`chip ${form.category === label ? 'on' : ''}`}
                    aria-pressed={form.category === label}
                    onClick={() => set({ category: label })}
                  >
                    <Icon size={16} strokeWidth={2} aria-hidden="true" style={{ color: colorFor(label) }} />
                    {label}
                  </button>
                );
              })}
            </div>
            <input
              id="tx-category"
              aria-label={t('customCategory')}
              placeholder={t('customCategory')}
              maxLength={40}
              value={form.category}
              onChange={(e) => set({ category: e.target.value })}
              {...aria('category')}
            />
            {err('category')}
          </fieldset>

          <div className="field">
            <label htmlFor="tx-date">{t('date')}</label>
            <input id="tx-date" type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} {...aria('date')} />
            {err('date')}
          </div>

          <div className="field">
            <label htmlFor="tx-note">{t('note')} <span className="muted">({t('optional')})</span></label>
            <input id="tx-note" maxLength={200} value={form.note} onChange={(e) => set({ note: e.target.value })} />
          </div>

          {!editing && (
            <label className="check">
              <input type="checkbox" checked={form.repeat} onChange={(e) => set({ repeat: e.target.checked })} />
              <span>
                <b><Repeat size={14} aria-hidden="true" /> {t('repeatMonthly')}</b>
                <small>{t('repeatHint')}</small>
              </span>
            </label>
          )}

          <footer className="drawer-foot">
            {editing && (
              <button type="button" className="btn danger-ghost" onClick={() => onDelete(initial)} disabled={busy}>
                <Trash2 size={16} aria-hidden="true" /> {t('delete')}
              </button>
            )}
            <span className="spacer" />
            <button type="button" className="btn" onClick={onClose}>{t('cancel')}</button>
            <button type="submit" className="btn primary" disabled={busy}>{busy ? t('saving') : t('save')}</button>
          </footer>
        </form>
      </aside>
    </>
  );
}
