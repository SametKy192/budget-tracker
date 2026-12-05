import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, ChevronLeft, ChevronRight, Wallet, TriangleAlert, Undo2, X } from 'lucide-react';
import { api } from './api.js';
import { translate } from './i18n.js';
import { sampleCsv, shiftMonth, store, stored, todayStr } from './ui.js';
import Summary from './Summary.jsx';
import { CategoryBars, TrendChart } from './Charts.jsx';
import TxList from './TxList.jsx';
import TxPanel from './TxPanel.jsx';
import ImportDialog from './ImportDialog.jsx';
import SettingsMenu, { CURRENCIES } from './SettingsMenu.jsx';

const fromBrowser = () => (navigator.language.startsWith('tr') ? 'tr' : 'en');

export default function App() {
  const [lang, setLang] = useState(() => stored('lang', fromBrowser()));
  const [theme, setTheme] = useState(() =>
    stored('theme', window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  );
  const [currency, setCurrency] = useState(() => stored('currency', fromBrowser() === 'tr' ? 'TRY' : 'USD'));
  const [month, setMonth] = useState(todayStr().slice(0, 7));
  const [data, setData] = useState({ txs: [], summary: null, prev: null, trend: [], limits: {}, rules: [] });
  const [filters, setFilters] = useState({ q: '', type: 'all', category: 'all' });
  const [panel, setPanel] = useState(null);
  const [importing, setImporting] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(0);

  const t = useCallback((k, v) => translate(lang, k, v), [lang]);
  const locale = lang === 'tr' ? 'tr-TR' : 'en-US';
  const money = useCallback(
    (n) => new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 2 }).format(n),
    [locale, currency]
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = lang;
    document.title = translate(lang, 'appName');
    store('theme', theme);
    store('lang', lang);
    store('currency', currency);
  }, [theme, lang, currency]);

  const notify = useCallback((text, { kind = 'ok', action } = {}) => {
    clearTimeout(toastTimer.current);
    setToast({ text, kind, action });
    toastTimer.current = setTimeout(() => setToast(null), action ? 8000 : 4000);
  }, []);

  const load = useCallback(async () => {
    try {
      const today = todayStr().slice(0, 7);
      if (month <= today) await api.applyRecurring(month);
      const [txs, summary, prev, trend, lim, rules] = await Promise.all([
        api.list(month),
        api.summary(month),
        api.summary(shiftMonth(month, -1)),
        api.trend(month, 6),
        api.categoryBudgets(),
        api.recurring(),
      ]);
      setData({ txs, summary, prev, trend, limits: Object.fromEntries(lim.map((l) => [l.category, l.amount])), rules });
    } catch (e) {
      notify(`${translate(lang, 'error')}: ${e.message}`, { kind: 'err' });
    }
  }, [month, lang, notify]);

  useEffect(() => {
    load();
  }, [load]);

  const attempt = async (fn, okText, opts) => {
    try {
      const r = await fn();
      if (okText) notify(okText, opts);
      await load();
      return r;
    } catch (e) {
      notify(`${t('error')}: ${e.message}`, { kind: 'err' });
      throw e;
    }
  };

  const saveTx = async (tx, repeat) => {
    const editing = panel?.id;
    try {
      await attempt(async () => {
        if (editing) await api.update(editing, tx);
        else {
          await api.add(tx);
          if (repeat) await api.addRecurring(tx);
        }
        if (tx.date.slice(0, 7) !== month) setMonth(tx.date.slice(0, 7));
      }, editing ? t('updated') : t('added'));
      setPanel(null);
    } catch {
      /* toast already shown, keep the panel open */
    }
  };

  const deleteTx = async (tx) => {
    setPanel(null);
    const { id, ...rest } = tx;
    try {
      await attempt(() => api.remove(id), t('deleted'), {
        action: {
          label: t('undo'),
          run: () => attempt(() => api.add(rest), t('restored')),
        },
      });
    } catch {
      /* toast already shown */
    }
  };

  const removeRule = (rule) => attempt(() => api.removeRecurring(rule.id)).catch(() => {});

  const pickFile = async (file) => {
    try {
      const text = await file.text();
      setImporting({ text, preview: await api.importPreview(text) });
    } catch (e) {
      notify(`${t('error')}: ${e.message}`, { kind: 'err' });
    }
  };

  const confirmImport = async (mode) => {
    try {
      const r = await attempt(() => api.importCsv(importing.text, mode));
      setImporting(null);
      notify(t('imported', { n: r.imported }));
    } catch {
      /* toast already shown */
    }
  };

  const loadSample = () =>
    attempt(async () => {
      const r = await api.importCsv(sampleCsv(month, lang), 'skip');
      if (!data.summary.budget) await api.setBudget(month, 25000);
      notify(t('imported', { n: r.imported }));
    }).catch(() => {});

  const setBudget = (amount) => attempt(() => api.setBudget(month, amount), t('budgetSaved'));
  const setLimit = (category, amount) => attempt(() => api.setCategoryBudget(category, amount), t('limitSaved'));

  const monthLabel = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1));
  }, [month, locale]);

  const groups = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    const map = new Map();
    for (const x of data.txs) {
      if (filters.type !== 'all' && x.type !== filters.type) continue;
      if (filters.category !== 'all' && x.category !== filters.category) continue;
      if (q && !`${x.category} ${x.note} ${x.amount}`.toLowerCase().includes(q)) continue;
      map.set(x.date, [...(map.get(x.date) ?? []), x]);
    }
    return [...map.entries()];
  }, [data.txs, filters]);

  const { summary } = data;
  const over = summary?.budget && summary.expense > summary.budget;
  const today = todayStr();

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo"><Wallet size={18} aria-hidden="true" /></span>
          <span className="brand-name">{t('appName')}</span>
        </div>

        <div className="month" role="group" aria-label={monthLabel}>
          <button type="button" className="btn icon" onClick={() => setMonth(shiftMonth(month, -1))} aria-label={t('prevMonth')}>
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <span className="month-label" aria-live="polite">{monthLabel}</span>
          <button type="button" className="btn icon" onClick={() => setMonth(shiftMonth(month, 1))} aria-label={t('nextMonth')}>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="top-actions">
          <button type="button" className="btn primary add-btn" onClick={() => setPanel({})}>
            <Plus size={16} aria-hidden="true" /> {t('addTx')}
          </button>
          <SettingsMenu
            t={t} lang={lang} setLang={setLang} theme={theme} setTheme={setTheme}
            currency={currency} setCurrency={setCurrency} money={money}
            rules={data.rules} onRemoveRule={removeRule} onPickFile={pickFile}
          />
        </div>
      </header>

      <main>
        {over && (
          <div className="banner" role="alert">
            <TriangleAlert size={18} aria-hidden="true" />
            {t('budgetAlert', { n: money(summary.expense - summary.budget) })}
          </div>
        )}

        {summary ? (
          <>
            <Summary t={t} money={money} summary={summary} prev={data.prev} trend={data.trend} month={month} onSetBudget={setBudget} />
            <div className="cols">
              <div className="col">
                <TxList
                  t={t} lang={lang} locale={locale} money={money} today={today}
                  groups={groups} hasAny={data.txs.length > 0}
                  filters={filters} setFilters={setFilters}
                  onEdit={(x) => setPanel(x)} onDelete={deleteTx}
                  onAdd={() => setPanel({})} onSample={loadSample}
                />
              </div>
              <div className="col">
                <CategoryBars t={t} money={money} byCategory={summary.byCategory} total={summary.expense} limits={data.limits} onSetLimit={setLimit} />
                <TrendChart t={t} locale={locale} money={money} data={data.trend} current={month} />
              </div>
            </div>
          </>
        ) : (
          <p className="muted pad" role="status">{t('loading')}</p>
        )}
      </main>

      <button type="button" className="fab" onClick={() => setPanel({})} aria-label={t('addTx')}>
        <Plus size={24} aria-hidden="true" />
      </button>

      {panel && (
        <TxPanel
          key={panel.id ?? 'new'}
          t={t} lang={lang} currencySymbol={CURRENCIES[currency]} today={today}
          initial={panel} onSave={saveTx} onDelete={deleteTx} onClose={() => setPanel(null)}
        />
      )}
      {importing && <ImportDialog t={t} money={money} preview={importing.preview} onConfirm={confirmImport} onCancel={() => setImporting(null)} />}

      <div className="toast-region" role="status" aria-live="polite">
        {toast && (
          <div className={`toast ${toast.kind}`}>
            <span>{toast.text}</span>
            {toast.action && (
              <button type="button" className="toast-action" onClick={() => { const run = toast.action.run; setToast(null); Promise.resolve(run()).catch(() => {}); }}>
                <Undo2 size={14} aria-hidden="true" /> {toast.action.label}
              </button>
            )}
            <button type="button" className="toast-close" onClick={() => setToast(null)} aria-label={t('close')}><X size={14} aria-hidden="true" /></button>
          </div>
        )}
      </div>
    </div>
  );
}
