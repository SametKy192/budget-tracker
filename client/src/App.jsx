import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';
import { CATEGORIES, iconFor, translate } from './i18n.js';
import Donut, { colorAt } from './Donut.jsx';

const pad = (n) => String(n).padStart(2, '0');
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const shiftMonth = (m, delta) => {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(y, mo - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
const stored = (k, fallback) => {
  try {
    return localStorage.getItem(k) || fallback;
  } catch {
    return fallback;
  }
};
const store = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* storage unavailable */
  }
};

const CURRENCIES = { TRY: '₺', USD: '$', EUR: '€' };

function sampleCsv(month, lang) {
  const rows = [
    [1, 'income', 'Maaş', 32000, ''],
    [2, 'expense', 'Kira', 12000, ''],
    [3, 'expense', 'Market', 1850, 'Haftalık alışveriş'],
    [5, 'expense', 'Faturalar', 1400, 'Elektrik + internet'],
    [6, 'expense', 'Ulaşım', 450, ''],
    [8, 'expense', 'Yeme-İçme', 780, 'Arkadaşlarla akşam yemeği'],
    [10, 'expense', 'Eğlence', 350, 'Sinema'],
    [12, 'expense', 'Market', 1320, ''],
    [14, 'expense', 'Sağlık', 600, ''],
    [15, 'income', 'Ek gelir', 4500, 'Freelance iş'],
    [17, 'expense', 'Giyim', 1250, ''],
  ];
  const find = (name) => CATEGORIES.find((c) => c.tr === name);
  const lines = ['date,type,category,amount,note'];
  for (const [day, type, cat, amount, note] of rows) {
    const c = find(cat);
    lines.push(`${month}-${pad(day)},${type},${c ? c[lang] : cat},${amount},${note}`);
  }
  return lines.join('\n');
}

export default function App() {
  const [lang, setLang] = useState(() => stored('lang', navigator.language.startsWith('tr') ? 'tr' : 'en'));
  const [theme, setTheme] = useState(() =>
    stored('theme', window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  );
  const [currency, setCurrency] = useState(() => stored('currency', navigator.language.startsWith('tr') ? 'TRY' : 'USD'));
  const [month, setMonth] = useState(todayStr().slice(0, 7));
  const [txs, setTxs] = useState([]);
  const [summary, setSummary] = useState(null);
  const [toast, setToast] = useState(null);
  const [budgetInput, setBudgetInput] = useState('');
  const [form, setForm] = useState({ type: 'expense', amount: '', category: '', note: '', date: todayStr() });

  const t = useCallback((k, v) => translate(lang, k, v), [lang]);
  const locale = lang === 'tr' ? 'tr-TR' : 'en-US';
  const money = useCallback(
    (n) => new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 2 }).format(n),
    [locale, currency]
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = lang;
    store('theme', theme);
    store('lang', lang);
    store('currency', currency);
  }, [theme, lang, currency]);

  const notify = useCallback((text, kind = 'ok') => {
    setToast({ text, kind });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const load = useCallback(async () => {
    try {
      const [l, s] = await Promise.all([api.list(month), api.summary(month)]);
      setTxs(l);
      setSummary(s);
      setBudgetInput(s.budget ?? '');
    } catch (e) {
      notify(`${translate(lang, 'error')}: ${e.message}`, 'err');
    }
  }, [month, lang, notify]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn, okMsg) => {
    try {
      await fn();
      if (okMsg) notify(okMsg);
      await load();
    } catch (e) {
      notify(`${t('error')}: ${e.message}`, 'err');
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (!form.category.trim()) return notify(t('category'), 'err');
    run(async () => {
      await api.add({ ...form, amount: Number(form.amount) });
      if (form.date.slice(0, 7) !== month) setMonth(form.date.slice(0, 7));
      setForm({ ...form, amount: '', note: '' });
    }, t('added'));
  };

  const importFile = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    run(async () => {
      const r = await api.importCsv(await file.text());
      notify(t('imported', { n: r.imported }));
    });
  };

  const loadSample = () =>
    run(async () => {
      const r = await api.importCsv(sampleCsv(month, lang));
      await api.setBudget(month, 25000);
      notify(t('imported', { n: r.imported }));
    });

  const monthLabel = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1));
  }, [month, locale]);

  const groups = useMemo(() => {
    const map = new Map();
    for (const x of txs) map.set(x.date, [...(map.get(x.date) ?? []), x]);
    return [...map.entries()];
  }, [txs]);

  const fmtDay = (d) => {
    if (d === todayStr()) return t('today');
    const [y, m, day] = d.split('-').map(Number);
    return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(y, m - 1, day));
  };

  const budget = summary?.budget;
  const pct = budget ? Math.round((summary.expense / budget) * 100) : null;
  const chips = CATEGORIES.filter((c) => c.type === form.type);

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <span className="logo">💰</span>
          <div>
            <h1>{t('title')}</h1>
            <p>{t('subtitle')}</p>
          </div>
        </div>
        <div className="tools">
          <select className="pill" value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label="currency">
            {Object.entries(CURRENCIES).map(([code, sym]) => (
              <option key={code} value={code}>{sym} {code}</option>
            ))}
          </select>
          <div className="seg">
            <button className={lang === 'tr' ? 'on' : ''} onClick={() => setLang('tr')}>TR</button>
            <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
          </div>
          <button className="pill icon" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label="theme">
            {theme === 'light' ? '🌙' : '☀️'}
          </button>
        </div>
      </header>

      <div className="monthbar">
        <button className="pill icon" onClick={() => setMonth(shiftMonth(month, -1))} aria-label={t('prev')}>‹</button>
        <h2>{monthLabel}</h2>
        <button className="pill icon" onClick={() => setMonth(shiftMonth(month, 1))} aria-label={t('next')}>›</button>
      </div>

      <div className="layout">
        <aside className="side">
          <section className="panel p-form">
            <h3>{t('newTx')}</h3>
            <form onSubmit={submit} className="form">
              <div className="seg wide">
                <button type="button" className={form.type === 'expense' ? 'on exp' : ''} onClick={() => setForm({ ...form, type: 'expense', category: '' })}>
                  ↓ {t('expense')}
                </button>
                <button type="button" className={form.type === 'income' ? 'on inc' : ''} onClick={() => setForm({ ...form, type: 'income', category: '' })}>
                  ↑ {t('income')}
                </button>
              </div>

              <label className="field amount">
                <span>{t('amount')}</span>
                <div className="money-input">
                  <b>{CURRENCIES[currency]}</b>
                  <input type="number" inputMode="decimal" min="0.01" step="any" required placeholder="0,00" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
                </div>
              </label>

              <div className="field">
                <span>{t('category')}</span>
                <div className="chips">
                  {chips.map((c) => (
                    <button type="button" key={c.tr} className={`chip ${form.category === c[lang] ? 'on' : ''}`} onClick={() => setForm({ ...form, category: c[lang] })}>
                      <i>{c.icon}</i>{c[lang]}
                    </button>
                  ))}
                </div>
                <input placeholder={t('customCategory')} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              </div>

              <div className="two">
                <label className="field">
                  <span>{t('date')}</span>
                  <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                </label>
                <label className="field">
                  <span>{t('note')}</span>
                  <input maxLength={200} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
                </label>
              </div>

              <button className={`submit ${form.type}`}>＋ {t('add')}</button>
            </form>
          </section>

          <section className="panel p-budget">
            <h3>{t('budget')}</h3>
            <p className="hint">{t('budgetHint')}</p>
            <form className="budget-form" onSubmit={(e) => { e.preventDefault(); run(() => api.setBudget(month, Number(budgetInput || 0)), t('save')); }}>
              <div className="money-input">
                <b>{CURRENCIES[currency]}</b>
                <input type="number" min="0" step="any" placeholder="0" value={budgetInput} onChange={(e) => setBudgetInput(e.target.value)} />
              </div>
              <button className="pill solid">{t('save')}</button>
            </form>
            {pct !== null && (
              <div className="progress">
                <div className="bar"><div className={pct > 100 ? 'over' : pct > 80 ? 'warn' : ''} style={{ width: `${Math.min(pct, 100)}%` }} /></div>
                <div className="progress-text">
                  <span>{t('budgetUsed', { p: pct })}</span>
                  <b className={pct > 100 ? 'neg' : ''}>
                    {pct > 100 ? t('budgetOver', { n: money(summary.expense - budget) }) : t('budgetLeft', { n: money(budget - summary.expense) })}
                  </b>
                </div>
              </div>
            )}
          </section>
        </aside>

        <main className="main">
          {summary && (
            <section className="hero">
              <div className="hero-main">
                <span>{t('thisMonth')}</span>
                <strong>{money(summary.balance)}</strong>
              </div>
              <div className="hero-stats">
                <div><span>↑ {t('income')}</span><b>{money(summary.income)}</b></div>
                <div><span>↓ {t('expense')}</span><b>{money(summary.expense)}</b></div>
              </div>
            </section>
          )}

          <section className="panel p-chart">
            <h3>{t('byCategory')}</h3>
            {summary?.byCategory.length ? (
              <div className="split">
                <Donut data={summary.byCategory} label={t('total')} value={money(summary.expense)} />
                <ul className="legend">
                  {summary.byCategory.map((c, i) => (
                    <li key={c.category}>
                      <i style={{ background: colorAt(i) }} />
                      <span>{iconFor(c.category)} {c.category}</span>
                      <em>{Math.round((c.total / summary.expense) * 100)}%</em>
                      <b>{money(c.total)}</b>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="muted">{t('noExpense')}</p>
            )}
          </section>

          <section className="panel p-list">
            <div className="panel-head">
              <h3>{t('transactions')}</h3>
              <div className="row">
                <a className="pill" href="/api/export.csv">⬇ {t('exportCsv')}</a>
                <label className="pill">⬆ {t('importCsv')}<input type="file" accept=".csv,text/csv" hidden onChange={importFile} /></label>
              </div>
            </div>

            {txs.length === 0 ? (
              <div className="empty">
                <div className="empty-icon">🧾</div>
                <h4>{t('emptyTitle')}</h4>
                <p>{t('emptyHint')}</p>
                <button className="pill solid" onClick={loadSample}>✨ {t('sample')}</button>
              </div>
            ) : (
              groups.map(([date, items]) => (
                <div key={date} className="day">
                  <h5>{fmtDay(date)}</h5>
                  <ul className="list">
                    {items.map((x) => (
                      <li key={x.id}>
                        <span className={`avatar ${x.type}`}>{iconFor(x.category)}</span>
                        <div className="meta">
                          <b>{x.category}</b>
                          {x.note && <small>{x.note}</small>}
                        </div>
                        <span className={`amt ${x.type}`}>{x.type === 'income' ? '+' : '−'}{money(x.amount)}</span>
                        <button className="del" onClick={() => run(() => api.remove(x.id))} aria-label={t('delete')} title={t('delete')}>✕</button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </section>
        </main>
      </div>

      {toast && <div className={`toast ${toast.kind}`} role="status">{toast.text}</div>}
    </div>
  );
}
