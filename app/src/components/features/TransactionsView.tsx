import { ArrowDown, ArrowUp, ArrowUpDown, Pencil, Trash2 } from 'lucide-react';
import { PAYMENT_LABELS, type Transaction } from '../../data/types.ts';
import { formatKurus, formatMoney } from '../../lib/money.ts';
import { useStore } from '../../state/store.tsx';
import { relativeDay, shortDate } from '../../lib/date.ts';
import { IconButton, cx } from '../ui/primitives.tsx';
import { CategoryBadge, CategoryLabel, useCategoryMap } from './shared.tsx';

export type SortKey = 'date' | 'amount';
export interface SortState {
  key: SortKey;
  dir: 'asc' | 'desc';
}
export interface Selection {
  selected: Set<string>;
  toggle: (id: string) => void;
  toggleAll: (checked: boolean) => void;
}

interface Props {
  txs: Transaction[];
  variant: 'compact' | 'full';
  selection?: Selection;
  sort?: { state: SortState; onSort: (key: SortKey) => void };
  onEdit: (tx: Transaction) => void;
  onDelete?: (tx: Transaction) => void;
  today: string;
}

const signed = (t: Transaction): string => `${t.type === 'income' ? '+' : '−'}${formatKurus(t.amountKurus)}`;
/** "$50,00" for transactions on a foreign-currency account, otherwise null. */
const original = (t: Transaction, currency: 'TRY' | 'USD' | 'EUR' | undefined): string | null =>
  t.foreignMinor !== undefined && currency && currency !== 'TRY' ? formatMoney(t.foreignMinor, currency) : null;

const amountClass = (t: Transaction): string => cx('tnum whitespace-nowrap text-right font-semibold', t.type === 'income' ? 'text-income' : 'text-expense');

function SortHead({ label, k, sort, align }: { label: string; k: SortKey; sort: NonNullable<Props['sort']>; align?: 'right' }) {
  const active = sort.state.key === k;
  const Icon = !active ? ArrowUpDown : sort.state.dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th scope="col" aria-sort={active ? (sort.state.dir === 'asc' ? 'ascending' : 'descending') : 'none'} className={cx('px-3 py-2 font-medium', align === 'right' && 'text-right')}>
      <button type="button" onClick={() => sort.onSort(k)} className={cx('inline-flex items-center gap-1 rounded-ctl hover:text-ink', align === 'right' && 'flex-row-reverse')}>
        {label}
        <Icon size={14} aria-hidden="true" />
      </button>
    </th>
  );
}

function Table({ txs, variant, selection, sort, onEdit, onDelete }: Props) {
  const cats = useCategoryMap();
  const accounts = useStore().data.accounts;
  const full = variant === 'full';
  const allSelected = Boolean(selection) && txs.length > 0 && txs.every((t) => selection?.selected.has(t.id));
  return (
    <table className="hidden w-full table-fixed text-sm md:table">
      <colgroup>
        {full && <col className="w-[40px]" />}
        <col className="w-[112px]" />
        <col className={full ? 'w-[176px]' : 'w-[168px]'} />
        <col />
        {full && <col className="hidden w-[128px] lg:table-column" />}
        <col className="w-[128px]" />
        {full && <col className="w-[88px]" />}
      </colgroup>
      <thead>
        <tr className="border-b border-line text-left text-xs text-muted">
          {full && (
            <th scope="col" className="px-3 py-3">
              <input
                type="checkbox"
                aria-label="Tümünü seç"
                checked={allSelected}
                onChange={(e) => selection?.toggleAll(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
            </th>
          )}
          {sort ? <SortHead label="Tarih" k="date" sort={sort} /> : <th scope="col" className="px-3 py-2 font-medium">Tarih</th>}
          <th scope="col" className="px-3 py-2 font-medium">Kategori</th>
          <th scope="col" className="px-3 py-2 font-medium">Açıklama</th>
          {full && <th scope="col" className="hidden px-3 py-2 font-medium lg:table-cell">Hesap</th>}
          {sort ? <SortHead label="Tutar" k="amount" sort={sort} align="right" /> : <th scope="col" className="px-3 py-3 text-right font-medium">Tutar</th>}
          {full && <th scope="col" className="px-3 py-3 text-right font-medium"><span className="sr-only">İşlemler</span></th>}
        </tr>
      </thead>
      <tbody>
        {txs.map((t) => {
          const cat = cats.get(t.categoryId);
          return (
            <tr key={t.id} className="h-12 border-b border-line last:border-0 hover:bg-subtle">
              {full && (
                <td className="px-3">
                  <input
                    type="checkbox"
                    aria-label={`${cat?.name ?? 'İşlem'} işlemini seç`}
                    checked={selection?.selected.has(t.id) ?? false}
                    onChange={() => selection?.toggle(t.id)}
                    className="h-4 w-4 accent-[var(--primary)]"
                  />
                </td>
              )}
              <td className="whitespace-nowrap px-3 text-muted">{shortDate(t.date)}</td>
              <td className="px-3">
                {full ? (
                  <CategoryLabel category={cat} />
                ) : (
                  <button type="button" onClick={() => onEdit(t)} className="flex w-full min-w-0 rounded-ctl text-left" aria-label={`Düzenle: ${cat?.name ?? ''} ${signed(t)}`}>
                    <CategoryLabel category={cat} />
                  </button>
                )}
              </td>
              <td className="truncate px-3 text-muted" title={t.note}>{t.note || '—'}</td>
              {full && <td className="hidden truncate px-3 text-muted lg:table-cell" title={PAYMENT_LABELS[t.paymentMethod]}>{accounts.find((a) => a.id === t.accountId)?.name ?? '—'}</td>}
              <td className={cx('px-3', amountClass(t))}>
                {signed(t)}
                {original(t, accounts.find((a) => a.id === t.accountId)?.currency) && (
                  <span className="block text-xs font-normal text-muted">{original(t, accounts.find((a) => a.id === t.accountId)?.currency)}</span>
                )}
              </td>
              {full && (
                <td className="px-3">
                  <span className="flex justify-end gap-1">
                    <IconButton icon={Pencil} label={`Düzenle: ${cat?.name ?? ''} ${signed(t)}`} onClick={() => onEdit(t)} className="h-8 w-8" />
                    {onDelete && <IconButton icon={Trash2} label={`Sil: ${cat?.name ?? ''} ${signed(t)}`} onClick={() => onDelete(t)} className="h-8 w-8" />}
                  </span>
                </td>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function DayList({ txs, onEdit, today }: Pick<Props, 'txs' | 'onEdit' | 'today'>) {
  const cats = useCategoryMap();
  const accounts = useStore().data.accounts;
  const days: [string, Transaction[]][] = [];
  for (const t of txs) {
    const last = days[days.length - 1];
    if (last && last[0] === t.date) last[1].push(t);
    else days.push([t.date, [t]]);
  }
  return (
    <div className="flex flex-col gap-4 md:hidden">
      {days.map(([date, items]) => {
        const net = items.reduce((s, t) => s + (t.type === 'income' ? t.amountKurus : -t.amountKurus), 0);
        return (
          <section key={date} aria-label={relativeDay(date, today)}>
            <header className="mb-2 flex items-baseline justify-between gap-3">
              <h3 className="text-xs font-semibold text-muted">{relativeDay(date, today)}</h3>
              <span className="tnum text-xs text-muted">{net >= 0 ? '+' : '−'}{formatKurus(Math.abs(net))}</span>
            </header>
            <ul className="flex flex-col">
              {items.map((t) => {
                const cat = cats.get(t.categoryId);
                return (
                  <li key={t.id} className="border-b border-line last:border-0">
                    <button type="button" onClick={() => onEdit(t)} className="flex h-14 w-full items-center gap-3 text-left" aria-label={`Düzenle: ${cat?.name ?? ''} ${signed(t)}`}>
                      <CategoryBadge category={cat} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{cat?.name ?? 'Silinmiş kategori'}</span>
                        <span className="block truncate text-xs text-muted">{t.note || PAYMENT_LABELS[t.paymentMethod]}{original(t, accounts.find((a) => a.id === t.accountId)?.currency) ? ` · ${original(t, accounts.find((a) => a.id === t.accountId)?.currency)}` : ''}</span>
                      </span>
                      <span className={amountClass(t)}>{signed(t)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function TransactionsView(props: Props) {
  return (
    <>
      <Table {...props} />
      <DayList txs={props.txs} onEdit={props.onEdit} today={props.today} />
    </>
  );
}
