import { Search, Pencil, Trash2, Receipt } from 'lucide-react';
import { CATEGORIES } from './i18n.js';
import { CategoryIcon } from './TxPanel.jsx';

export default function TxList({ t, lang, locale, money, groups, hasAny, filters, setFilters, onEdit, onDelete, onAdd, onSample, today }) {
  const filtering = filters.q || filters.type !== 'all' || filters.category !== 'all';
  const categories = [...new Set([...CATEGORIES.map((c) => c[lang]), ...groups.flatMap(([, items]) => items.map((x) => x.category))])];

  const dayLabel = (d) => {
    if (d === today) return t('today');
    const [y, m, day] = d.split('-').map(Number);
    const date = new Date(y, m - 1, day);
    const yest = new Date();
    yest.setDate(yest.getDate() - 1);
    const label = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(date);
    return date.toDateString() === yest.toDateString() ? `${t('yesterday')} · ${label}` : label;
  };

  return (
    <section className="card" aria-labelledby="tx-title">
      <h2 id="tx-title">{t('transactions')}</h2>

      {hasAny && (
        <div className="toolbar">
          <div className="search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              aria-label={t('search')}
              placeholder={t('searchPh')}
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
            />
          </div>
          <div className="seg" role="radiogroup" aria-label={t('type')}>
            {['all', 'income', 'expense'].map((k) => (
              <button key={k} type="button" role="radio" aria-checked={filters.type === k} className={filters.type === k ? 'on' : ''} onClick={() => setFilters({ ...filters, type: k })}>
                {t(k)}
              </button>
            ))}
          </div>
          <select aria-label={t('category')} value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}>
            <option value="all">{t('allCategories')}</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      )}

      {!hasAny ? (
        <div className="empty">
          <div className="empty-icon"><Receipt size={28} strokeWidth={1.5} aria-hidden="true" /></div>
          <h3>{t('emptyTitle')}</h3>
          <p>{t('emptyHint')}</p>
          <div className="row center">
            <button type="button" className="btn primary" onClick={onAdd}>{t('addFirst')}</button>
            <button type="button" className="btn" onClick={onSample}>{t('sample')}</button>
          </div>
        </div>
      ) : groups.length === 0 ? (
        <div className="empty small">
          <p>{t('noResults')}</p>
          {filtering && (
            <button type="button" className="btn" onClick={() => setFilters({ q: '', type: 'all', category: 'all' })}>{t('clearFilters')}</button>
          )}
        </div>
      ) : (
        <div className="days">
          {groups.map(([date, items]) => {
            const total = items.reduce((s, x) => s + (x.type === 'income' ? x.amount : -x.amount), 0);
            return (
              <section key={date} className="day" aria-label={dayLabel(date)}>
                <header className="day-head">
                  <h3>{dayLabel(date)}</h3>
                  <span className="num muted" title={t('dayTotal')}>{total >= 0 ? '+' : '−'}{money(Math.abs(total))}</span>
                </header>
                <ul className="rows">
                  {items.map((x) => (
                    <li key={x.id}>
                      <span className="avatar"><CategoryIcon name={x.category} /></span>
                      <button type="button" className="row-main" onClick={() => onEdit(x)} aria-label={`${t('edit')}: ${x.category} ${money(x.amount)}`}>
                        <b>{x.category}</b>
                        {x.note && <small>{x.note}</small>}
                      </button>
                      <span className={`amt num ${x.type}`}>{x.type === 'income' ? '+' : '−'}{money(x.amount)}</span>
                      <span className="row-actions">
                        <button type="button" className="btn icon ghost sm" onClick={() => onEdit(x)} aria-label={`${t('edit')}: ${x.category}`}><Pencil size={15} aria-hidden="true" /></button>
                        <button type="button" className="btn icon ghost sm" onClick={() => onDelete(x)} aria-label={`${t('delete')}: ${x.category}`}><Trash2 size={15} aria-hidden="true" /></button>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}

