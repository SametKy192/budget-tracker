import { useState } from 'react';
import { ArrowUpRight, ArrowDownRight, TriangleAlert, Check, X, TrendingUp, TrendingDown, Pencil } from 'lucide-react';
import { daysInMonth, parseAmount, todayStr } from './ui.js';

function Delta({ t, current, previous }) {
  if (!previous) return null;
  const pct = Math.round(((current - previous) / previous) * 100);
  const Icon = pct >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="delta">
      <Icon size={14} aria-hidden="true" />
      <span className="num">{pct > 0 ? '+' : ''}{pct}%</span> {t('vsLastMonth')}
    </span>
  );
}

function Spark({ data, current }) {
  const max = Math.max(1, ...data.map((d) => d.expense));
  return (
    <div className="spark" aria-hidden="true">
      {data.map((d) => (
        <span key={d.month} className={d.month === current ? 'cur' : ''} style={{ height: `${Math.max((d.expense / max) * 100, 6)}%` }} />
      ))}
    </div>
  );
}

function Ring({ t, pct, over }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const p = Math.min(pct, 100) / 100;
  return (
    <div className="ring-wrap" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(pct, 100)} aria-label={t('budget')}>
      <svg viewBox="0 0 120 120" className="ring" aria-hidden="true">
        <defs>
          <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6366F1" />
            <stop offset="1" stopColor="#EC4899" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--track)" strokeWidth="12" />
        <circle cx="60" cy="60" r={r} fill="none" stroke={over ? 'var(--expense)' : 'url(#ring-grad)'} strokeWidth="12" strokeLinecap="round"
          strokeDasharray={`${c * p} ${c}`} transform="rotate(-90 60 60)" className="ring-arc" />
      </svg>
      <span className="ring-text num">{pct}%</span>
    </div>
  );
}

function BudgetCard({ t, money, summary, month, onSetBudget }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const { budget, expense } = summary;
  const pct = budget ? Math.round((expense / budget) * 100) : 0;
  const over = Boolean(budget && expense > budget);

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
    <article className={`budget-card ${over ? 'alert' : ''}`} aria-labelledby="st-budget">
      <header className="bc-head">
        <h3 id="st-budget">{t('budget')}</h3>
        {!editing && (
          <button type="button" className="link" onClick={start}>
            <Pencil size={13} aria-hidden="true" /> {budget ? t('edit') : t('budgetSet')}
          </button>
        )}
      </header>

      {editing ? (
        <form className="inline-edit" onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && setEditing(false)}>
          <input autoFocus inputMode="decimal" aria-label={t('budgetInput')} placeholder={t('budgetInput')} value={value} onChange={(e) => setValue(e.target.value)} />
          <button type="submit" className="btn icon primary" aria-label={t('save')}><Check size={16} aria-hidden="true" /></button>
          <button type="button" className="btn icon ghost" onClick={() => setEditing(false)} aria-label={t('cancel')}><X size={16} aria-hidden="true" /></button>
        </form>
      ) : budget ? (
        <div className="bc-body">
          <Ring t={t} pct={pct} over={over} />
          <div className="bc-text">
            <p className="num bc-spent">{money(expense)}<span className="of"> / {money(budget)}</span></p>
            <p className={`bc-note ${over ? 'neg' : ''}`}>
              {over && <TriangleAlert size={14} aria-hidden="true" />}
              {over ? t('budgetOver', { n: money(expense - budget) }) : t('budgetLeft', { n: money(budget - expense) })}
            </p>
            {daily != null && <p className="chip-note num">{t('dailyAllowance', { n: money(daily) })}</p>}
          </div>
        </div>
      ) : (
        <div className="bc-body">
          <Ring t={t} pct={0} over={false} />
          <p className="muted">{t('budgetEmpty')}</p>
        </div>
      )}
    </article>
  );
}

export default function Summary({ t, money, summary, prev, trend, month, onSetBudget }) {
  return (
    <section className="hero-grid" aria-label={t('balance')}>
      <article className="hero" aria-labelledby="st-balance">
        <div className="hero-top">
          <div>
            <h3 id="st-balance">{t('balance')}</h3>
            <p className="hero-balance num">{money(summary.balance)}</p>
          </div>
          <Spark data={trend} current={month} />
        </div>
        <div className="hero-pills">
          <div className="hero-pill">
            <span className="hp-icon"><TrendingUp size={16} aria-hidden="true" /></span>
            <div>
              <span className="hp-label">{t('income')}</span>
              <b className="num">{money(summary.income)}</b>
              <Delta t={t} current={summary.income} previous={prev?.income} />
            </div>
          </div>
          <div className="hero-pill">
            <span className="hp-icon"><TrendingDown size={16} aria-hidden="true" /></span>
            <div>
              <span className="hp-label">{t('expense')}</span>
              <b className="num">{money(summary.expense)}</b>
              <Delta t={t} current={summary.expense} previous={prev?.expense} />
            </div>
          </div>
        </div>
      </article>
      <BudgetCard t={t} money={money} summary={summary} month={month} onSetBudget={onSetBudget} />
    </section>
  );
}
