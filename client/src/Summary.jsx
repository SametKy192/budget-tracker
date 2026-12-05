import { useState } from 'react';
import { ArrowUpRight, ArrowDownRight, TriangleAlert, Check, X } from 'lucide-react';
import { daysInMonth, parseAmount, todayStr } from './ui.js';

function Delta({ t, current, previous }) {
  if (!previous) return <p className="delta muted ph">&nbsp;</p>;
  const pct = Math.round(((current - previous) / previous) * 100);
  const Icon = pct >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <p className="delta muted">
      <Icon size={14} aria-hidden="true" />
      <span className="num">{pct > 0 ? '+' : ''}{pct}%</span> {t('vsLastMonth')}
    </p>
  );
}

function BudgetCard({ t, money, summary, month, onSetBudget }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const { budget, expense } = summary;
  const pct = budget ? Math.round((expense / budget) * 100) : 0;
  const over = budget && expense > budget;

  const start = () => {
    setValue(budget ? String(budget).replace('.', ',') : '');
    setEditing(true);
  };
  const submit = async (e) => {
    e.preventDefault();
    const n = value.trim() === '' ? 0 : parseAmount(value);
    if (!Number.isFinite(n) || n < 0) return;
    await onSetBudget(n);
    setEditing(false);
  };

  const today = todayStr();
  const daysLeft = daysInMonth(month) - Number(today.slice(8, 10)) + 1;
  const daily = month === today.slice(0, 7) && budget && !over ? (budget - expense) / daysLeft : null;

  return (
    <article className={`stat ${over ? 'alert' : ''}`} aria-labelledby="st-budget">
      <header className="stat-head">
        <h3 id="st-budget">{t('budget')}</h3>
        {!editing && (
          <button type="button" className="link" onClick={start}>{budget ? t('edit') : t('budgetSet')}</button>
        )}
      </header>

      {editing ? (
        <form className="inline-edit" onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && setEditing(false)}>
          <input autoFocus inputMode="decimal" aria-label={t('budgetInput')} placeholder={t('budgetInput')} value={value} onChange={(e) => setValue(e.target.value)} />
          <button type="submit" className="btn icon" aria-label={t('save')}><Check size={16} aria-hidden="true" /></button>
          <button type="button" className="btn icon ghost" onClick={() => setEditing(false)} aria-label={t('cancel')}><X size={16} aria-hidden="true" /></button>
        </form>
      ) : budget ? (
        <>
          <p className="stat-value num">{money(expense)}<span className="of"> / {money(budget)}</span></p>
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(pct, 100)} aria-label={t('budget')}>
            <div className={over ? 'over' : ''} style={{ width: `${Math.min(pct, 100)}%` }} />
          </div>
          <p className={`delta ${over ? 'neg' : 'muted'}`}>
            {over && <TriangleAlert size={14} aria-hidden="true" />}
            {over ? t('budgetOver', { n: money(expense - budget) }) : `${t('budgetUsedPct', { p: pct })} · ${t('budgetLeft', { n: money(budget - expense) })}`}
          </p>
          {daily != null && <p className="delta muted num">{t('dailyAllowance', { n: money(daily) })}</p>}
        </>
      ) : (
        <p className="muted">{t('budgetEmpty')}</p>
      )}
    </article>
  );
}

export default function Summary({ t, money, summary, prev, month, onSetBudget }) {
  return (
    <section className="stats" aria-label={t('balance')}>
      <article className="stat" aria-labelledby="st-balance">
        <h3 id="st-balance">{t('balance')}</h3>
        <p className="stat-value big num">{money(summary.balance)}</p>
        <p className="delta muted ph">&nbsp;</p>
      </article>
      <article className="stat" aria-labelledby="st-income">
        <h3 id="st-income">{t('income')}</h3>
        <p className="stat-value num income-text">{money(summary.income)}</p>
        <Delta t={t} current={summary.income} previous={prev?.income} />
      </article>
      <article className="stat" aria-labelledby="st-expense">
        <h3 id="st-expense">{t('expense')}</h3>
        <p className="stat-value num expense-text">{money(summary.expense)}</p>
        <Delta t={t} current={summary.expense} previous={prev?.expense} />
      </article>
      <BudgetCard t={t} money={money} summary={summary} month={month} onSetBudget={onSetBudget} />
    </section>
  );
}
