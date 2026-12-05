import { useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useDialog } from './ui.js';

export default function ImportDialog({ t, money, preview, onConfirm, onCancel }) {
  const ref = useDialog(onCancel);
  const busy = useRef(false);
  const [working, setWorking] = useState(false);
  const { total, newCount, duplicateCount, invalid, duplicates } = preview;

  const run = async (mode) => {
    if (busy.current) return;
    busy.current = true;
    setWorking(true);
    try {
      await onConfirm(mode);
    } finally {
      busy.current = false;
      setWorking(false);
    }
  };

  return (
    <>
      <div className="overlay" onClick={onCancel} aria-hidden="true" />
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="imp-title" ref={ref}>
        <header className="drawer-head">
          <h2 id="imp-title">{t('importTitle')}</h2>
          <button type="button" className="btn icon ghost" onClick={onCancel} aria-label={t('close')}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="dialog-body">
          <p>{t('importFound', { n: total })}</p>
          <ul className="import-stats">
            <li>{t('importNew', { n: newCount })}</li>
            <li>{t('importDup', { n: duplicateCount })}</li>
            {invalid > 0 && <li>{t('importInvalid', { n: invalid })}</li>}
          </ul>

          {duplicateCount > 0 && (
            <>
              <p className="muted">{t('importDupList')}</p>
              <ul className="dup-list">
                {duplicates.map((d, i) => (
                  <li key={i}>
                    <span>{d.date}</span>
                    <span>{d.category}</span>
                    <b>{money(d.amount)}</b>
                  </li>
                ))}
              </ul>
            </>
          )}
          {newCount === 0 && duplicateCount === 0 && <p className="muted">{t('importNothing')}</p>}
        </div>

        <footer className="drawer-foot">
          <button type="button" className="btn" onClick={onCancel} disabled={working}>{t('cancel')}</button>
          <span className="spacer" />
          {duplicateCount > 0 ? (
            <>
              <button type="button" className="btn" onClick={() => run('all')} disabled={working || total - invalid === 0}>
                {t('importAll', { n: newCount + duplicateCount })}
              </button>
              <button type="button" className="btn primary" data-autofocus onClick={() => run('skip')} disabled={working || newCount === 0}>
                {t('importSkip', { n: newCount })}
              </button>
            </>
          ) : (
            <button type="button" className="btn primary" data-autofocus onClick={() => run('skip')} disabled={working || newCount === 0}>
              {t('importAdd', { n: newCount })}
            </button>
          )}
        </footer>
      </div>
    </>
  );
}
