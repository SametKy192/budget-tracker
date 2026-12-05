import { useEffect, useRef, useState } from 'react';
import { Settings, Download, Upload, Repeat, Trash2 } from 'lucide-react';

export const CURRENCIES = { TRY: '₺', USD: '$', EUR: '€' };

export default function SettingsMenu({ t, lang, setLang, theme, setTheme, currency, setCurrency, money, rules, onRemoveRule, onPickFile }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const btn = useRef(null);
  const file = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => !wrap.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btn.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="menu-wrap" ref={wrap}>
      <button ref={btn} type="button" className="btn icon" aria-label={t('settings')} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Settings size={18} aria-hidden="true" />
      </button>

      {open && (
        <div className="menu" role="dialog" aria-label={t('settings')}>
          <div className="menu-row">
            <span id="m-lang">{t('language')}</span>
            <div className="seg" role="radiogroup" aria-labelledby="m-lang">
              {['tr', 'en'].map((l) => (
                <button key={l} type="button" role="radio" aria-checked={lang === l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>{l.toUpperCase()}</button>
              ))}
            </div>
          </div>
          <div className="menu-row">
            <span id="m-cur">{t('currency')}</span>
            <select aria-labelledby="m-cur" value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {Object.entries(CURRENCIES).map(([code, sym]) => <option key={code} value={code}>{sym} {code}</option>)}
            </select>
          </div>
          <div className="menu-row">
            <span id="m-theme">{t('theme')}</span>
            <div className="seg" role="radiogroup" aria-labelledby="m-theme">
              {['light', 'dark'].map((k) => (
                <button key={k} type="button" role="radio" aria-checked={theme === k} className={theme === k ? 'on' : ''} onClick={() => setTheme(k)}>{t(k)}</button>
              ))}
            </div>
          </div>

          <hr />
          <a className="menu-item" href="/api/export.csv" download><Download size={16} aria-hidden="true" /> {t('exportCsv')}</a>
          <button type="button" className="menu-item" onClick={() => file.current?.click()}><Upload size={16} aria-hidden="true" /> {t('importCsv')}</button>
          <input
            ref={file}
            type="file"
            accept=".csv,text/csv"
            hidden
            onChange={(e) => {
              const f = e.target.files[0];
              e.target.value = '';
              if (f) {
                setOpen(false);
                onPickFile(f);
              }
            }}
          />

          <hr />
          <div className="menu-title"><Repeat size={14} aria-hidden="true" /> {t('recurring')}</div>
          {rules.length === 0 ? (
            <p className="muted small-text">{t('noRecurring')}</p>
          ) : (
            <ul className="rules">
              {rules.map((r) => (
                <li key={r.id}>
                  <span>
                    <b>{r.category}</b>
                    <small>{t('everyMonthDay', { d: r.day })}</small>
                  </span>
                  <span className={`num ${r.type}`}>{r.type === 'income' ? '+' : '−'}{money(r.amount)}</span>
                  <button type="button" className="btn icon ghost sm" onClick={() => onRemoveRule(r)} aria-label={`${t('removeRule')}: ${r.category}`}>
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
