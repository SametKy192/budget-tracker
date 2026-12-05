import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { translate } from './i18n.js';
import Donut, { colorAt } from './Donut.jsx';

const today = () => new Date().toISOString().slice(0, 10);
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

export default function App() {
  const [lang, setLang] = useState(() => stored('lang', navigator.language.startsWith('tr') ? 'tr' : 'en'));
  const [theme, setTheme] = useState(() => stored('theme', 'light'));
  const [month, setMonth] = useState(today().slice(0, 7));
  const [txs, setTxs] = useState([]);
  const [summary, setSummary] = useState(null);
  const [msg, setMsg] = useState('');
  const [budgetInput, setBudgetInput] = useState('');
  const [form, setForm] = useState({ type: 'expense', amount: '', category: '', note: '', date: today() });

  const t = (k, v) => translate(lang, k, v);
  const money = (n) => new Intl.NumberFormat(lang === 'tr' ? 'tr-TR' : 'en-US', { maximumFractionDigits: 2 }).format(n);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = lang;
    store('theme', theme);
    store('lang', lang);
  }, [theme, lang]);

  const load = useCallback(async () => {
    try {
      const [l, s] = await Promise.all([api.list(month), api.summary(month)]);
      setTxs(l);
      setSummary(s);
      setBudgetInput(s.budget ?? '');
    } catch (e) {
      setMsg(`${translate(lang, 'error')}: ${e.message}`);
    }
  }, [month, lang]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn, ok) => {
    try {
      await fn();
      setMsg(ok ?? '');
      await load();
    } catch (e) {
      setMsg(`${t('error')}: ${e.message}`);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      await api.add({ ...form, amount: Number(form.amount) });
      setForm({ ...form, amount: '', note: '' });
    });
  };

  const importFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    run(async () => {
      const r = await api.importCsv(await file.text());
      setMsg(t('imported', { n: r.imported }));
    });
  };

  const pct = summary?.budget ? Math.round((summary.expense / summary.budget) * 100) : null;

  return (
    <main>
      <header>
        <h1>💰 {t('title')}</h1>
        <div className="tools">
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} aria-label="month" />
          <button onClick={() => setLang(lang === 'tr' ? 'en' : 'tr')}>{lang === 'tr' ? 'EN' : 'TR'}</button>
          <button onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label={t('theme')}>
            {theme === 'light' ? '🌙' : '☀️'}
          </button>
        </div>
      </header>

      {msg && <p className="msg" role="status">{msg}</p>}

      {summary && (
        <section className="cards">
          <div className="card"><span>{t('income')}</span><strong className="pos">{money(summary.income)}</strong></div>
          <div className="card"><span>{t('expense')}</span><strong className="neg">{money(summary.expense)}</strong></div>
          <div className="card"><span>{t('balance')}</span><strong>{money(summary.balance)}</strong></div>
        </section>
      )}

      <section className="panel">
        <h2>{t('budget')}</h2>
        <form className="row" onSubmit={(e) => { e.preventDefault(); run(() => api.setBudget(month, Number(budgetInput || 0))); }}>
          <input type="number" min="0" step="any" value={budgetInput} onChange={(e) => setBudgetInput(e.target.value)} />
          <button>{t('save')}</button>
        </form>
        {pct !== null && (
          <>
            <div className="bar"><div className={pct > 100 ? 'over' : ''} style={{ width: `${Math.min(pct, 100)}%` }} /></div>
            <small>{pct > 100 ? t('budgetOver') : t('budgetUsed', { p: pct })}</small>
          </>
        )}
      </section>

      <section className="panel">
        <h2>{t('add')}</h2>
        <form className="grid" onSubmit={submit}>
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} aria-label={t('type')}>
            <option value="expense">{t('expense')}</option>
            <option value="income">{t('income')}</option>
          </select>
          <input type="number" min="0.01" step="any" required placeholder={t('amount')} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          <input required placeholder={t('category')} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          <input placeholder={t('note')} maxLength={200} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          <button className="primary">{t('add')}</button>
        </form>
      </section>

      {summary?.byCategory.length > 0 && (
        <section className="panel split">
          <Donut data={summary.byCategory} />
          <div>
            <h2>{t('byCategory')}</h2>
            <ul className="legend">
              {summary.byCategory.map((c, i) => (
                <li key={c.category}><i style={{ background: colorAt(i) }} />{c.category}<b>{money(c.total)}</b></li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="panel">
        <div className="row spread">
          <h2>{t('transactions')}</h2>
          <div className="row">
            <a className="btn" href="/api/export.csv">{t('exportCsv')}</a>
            <label className="btn">{t('importCsv')}<input type="file" accept=".csv,text/csv" hidden onChange={importFile} /></label>
          </div>
        </div>
        {txs.length === 0 ? (
          <p className="muted">{t('empty')}</p>
        ) : (
          <ul className="list">
            {txs.map((x) => (
              <li key={x.id}>
                <div><b>{x.category}</b><small>{x.date}{x.note && ` · ${x.note}`}</small></div>
                <span className={x.type === 'income' ? 'pos' : 'neg'}>{x.type === 'income' ? '+' : '-'}{money(x.amount)}</span>
                <button className="ghost" onClick={() => run(() => api.remove(x.id))} aria-label={t('delete')}>✕</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
