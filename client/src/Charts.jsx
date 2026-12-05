import { useState } from 'react';
import { Target, TriangleAlert, Check, X } from 'lucide-react';
import { CategoryIcon } from './TxPanel.jsx';
import { colorFor, parseAmount } from './ui.js';

function LimitEditor({ t, category, current, onSave, onClose }) {
  const [value, setValue] = useState(current ? String(current).replace('.', ',') : '');
  const submit = (e) => {
    e.preventDefault();
    const n = value.trim() === '' ? 0 : parseAmount(value);
    if (Number.isFinite(n) && n >= 0) onSave(category, n);
  };
  return (
    <form className="inline-edit" onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <input
        data-autofocus
        autoFocus
        inputMode="decimal"
        aria-label={t('limitFor', { c: category })}
        placeholder={t('limitFor', { c: category })}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <button type="submit" className="btn icon" aria-label={t('save')}><Check size={16} aria-hidden="true" /></button>
      <button type="button" className="btn icon ghost" onClick={onClose} aria-label={t('cancel')}><X size={16} aria-hidden="true" /></button>
    </form>
  );
}

export function CategoryBars({ t, money, byCategory, total, limits, onSetLimit }) {
  const [editing, setEditing] = useState(null);
  const max = byCategory[0]?.total || 1;

  return (
    <section className="card" aria-labelledby="cat-title">
      <h2 id="cat-title">{t('whereMoney')}</h2>
      {byCategory.length > 0 && (
        <div className="stack" role="img" aria-label={byCategory.map((c) => `${c.category} %${Math.round((c.total / total) * 100)}`).join(', ')}>
          {byCategory.map((c) => (
            <span key={c.category} style={{ flexGrow: c.total, background: colorFor(c.category) }} title={`${c.category}: ${money(c.total)}`} />
          ))}
        </div>
      )}
      {byCategory.length === 0 ? (
        <p className="muted pad">{t('noExpenses')}</p>
      ) : (
        <ul className="bars">
          {byCategory.map((c) => {
            const limit = limits[c.category];
            const over = limit && c.total > limit;
            return (
              <li key={c.category}>
                <div className="bar-head">
                  <span className="bar-name"><CategoryIcon name={c.category} small /> {c.category}</span>
                  <span className="bar-val">
                    <b className="num">{money(c.total)}</b>
                    <span className="muted num">{t('ofTotal', { p: Math.round((c.total / total) * 100) })}</span>
                  </span>
                </div>
                <div className="track" role="presentation">
                  <div className={`fill ${over ? 'over' : ''}`} style={{ width: `${Math.max((c.total / max) * 100, 2)}%`, '--c': colorFor(c.category) }} />
                </div>
                {editing === c.category ? (
                  <LimitEditor
                    t={t}
                    category={c.category}
                    current={limit}
                    onSave={async (cat, n) => {
                      await onSetLimit(cat, n);
                      setEditing(null);
                    }}
                    onClose={() => setEditing(null)}
                  />
                ) : (
                  <div className="bar-foot">
                    {limit ? (
                      <span className={`limit ${over ? 'over' : ''}`}>
                        {over && <TriangleAlert size={14} aria-hidden="true" />}
                        {t('limit')} {money(limit)} · {over ? t('limitOver', { n: money(c.total - limit) }) : t('limitLeft', { n: money(limit - c.total) })}
                      </span>
                    ) : (
                      <span />
                    )}
                    <button type="button" className={`link ${limit ? '' : 'set-limit'}`} onClick={() => setEditing(c.category)}>
                      <Target size={14} aria-hidden="true" /> {limit ? t('edit') : t('setLimit')}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function TrendChart({ t, locale, money, data, current }) {
  const W = 560;
  const H = 200;
  const padL = 8;
  const padB = 28;
  const padT = 12;
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));
  const plotH = H - padB - padT;
  const slot = (W - padL) / Math.max(data.length, 1);
  const bw = Math.min(26, slot / 3);
  const y = (v) => padT + plotH - (v / max) * plotH;
  const label = (m) => new Intl.DateTimeFormat(locale, { month: 'short' }).format(new Date(Number(m.slice(0, 4)), Number(m.slice(5)) - 1, 1));

  return (
    <section className="card" aria-labelledby="trend-title">
      <div className="card-head">
        <h2 id="trend-title">{t('trend')}</h2>
        <ul className="legend">
          <li><i className="sw income" aria-hidden="true" />{t('income')}</li>
          <li><i className="sw expense" aria-hidden="true" />{t('expense')}</li>
        </ul>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="trend" role="img" aria-label={t('trendLabel')}>
        {[0, 0.5, 1].map((f) => (
          <line key={f} x1={padL} x2={W} y1={padT + plotH * f} y2={padT + plotH * f} className="grid" />
        ))}
        {data.map((d, i) => {
          const cx = padL + slot * i + slot / 2;
          return (
            <g key={d.month} className={d.month === current ? 'cur' : ''}>
              <rect x={cx - bw - 2} y={y(d.income)} width={bw} height={Math.max(plotH - (y(d.income) - padT), d.income ? 2 : 0)} rx="3" className="b-income">
                <title>{`${label(d.month)} · ${t('income')}: ${money(d.income)}`}</title>
              </rect>
              <rect x={cx + 2} y={y(d.expense)} width={bw} height={Math.max(plotH - (y(d.expense) - padT), d.expense ? 2 : 0)} rx="3" className="b-expense">
                <title>{`${label(d.month)} · ${t('expense')}: ${money(d.expense)}`}</title>
              </rect>
              <text x={cx} y={H - 8} textAnchor="middle" className="axis">{label(d.month)}</text>
            </g>
          );
        })}
      </svg>
      <table className="sr-only">
        <caption>{t('trendLabel')}</caption>
        <thead><tr><th>{t('date')}</th><th>{t('income')}</th><th>{t('expense')}</th></tr></thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.month}><td>{d.month}</td><td>{money(d.income)}</td><td>{money(d.expense)}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
