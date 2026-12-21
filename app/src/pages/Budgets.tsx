import { useMemo, useState } from 'react';
import { Copy, Pencil, Plus } from 'lucide-react';
import { useStore } from '../state/store.tsx';
import { useUi } from '../state/ui.tsx';
import type { Category } from '../data/types.ts';
import { STATUS_LABEL, budgetOverview, budgetStatus, changeLabel, overLimitCategories, summarize, usedPercent, type BudgetStatus } from '../lib/calc.ts';
import { monthLabel, monthOf, shiftMonth } from '../lib/date.ts';
import { formatKurus } from '../lib/money.ts';
import { Badge, Button, Card, ProgressBar, cx } from '../components/ui/primitives.tsx';
import { ConfirmDialog } from '../components/ui/Modal.tsx';
import { CategoryBadge } from '../components/features/shared.tsx';
import { LimitModal } from '../components/features/modals.tsx';

const TONE: Record<BudgetStatus, 'ok' | 'warn' | 'over'> = { ok: 'ok', near: 'warn', over: 'over' };
const BAR: Record<BudgetStatus, 'primary' | 'warn' | 'expense'> = { ok: 'primary', near: 'warn', over: 'expense' };

export default function Budgets() {
  const store = useStore();
  const { data } = store;
  const { month, notify } = useUi();
  const [editing, setEditing] = useState<Category | null>(null);
  const [confirmCopy, setConfirmCopy] = useState(false);

  const expenseCats = data.categories.filter((c) => c.type === 'expense');
  const spentBy = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of data.transactions) {
      if (t.type === 'expense' && monthOf(t.date) === month) m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + t.amountKurus);
    }
    return m;
  }, [data.transactions, month]);

  const prevMonth = shiftMonth(month, -1);
  const prevSpentBy = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of data.transactions) {
      if (t.type === 'expense' && monthOf(t.date) === prevMonth) m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + t.amountKurus);
    }
    return m;
  }, [data.transactions, prevMonth]);

  const limitOf = (id: string): number => data.budgets.find((b) => b.month === month && b.categoryId === id)?.limitKurus ?? 0;
  const totalSpent = summarize(data.transactions, month).expense;
  const overview = budgetOverview(data.budgets, month, totalSpent, data.settings.defaultBudgetKurus);
  const overNames = overLimitCategories(spentBy, new Map(expenseCats.map((c) => [c.id, limitOf(c.id)]))).map((id) => expenseCats.find((c) => c.id === id)?.name ?? id);
  const prev = shiftMonth(month, -1);
  const usedPct = usedPercent(overview.spent, overview.limit);
  const hasOwn = data.budgets.some((b) => b.month === month);

  const copy = () => {
    const n = store.copyBudgets(prev, month);
    notify(n === 0 ? `${monthLabel(prev)} için bütçe bulunamadı.` : `${n} kategori limiti ${monthLabel(prev)} ayından kopyalandı.`, { kind: n === 0 ? 'error' : 'success' });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card aria-label="Toplam bütçe"><p className="text-sm text-muted">Toplam Bütçe</p><p className="tnum mt-2 text-[28px] font-bold leading-tight">{formatKurus(overview.limit)}</p></Card>
        <Card aria-label="Harcanan"><p className="text-sm text-muted">Harcanan</p><p className="tnum mt-2 text-[28px] font-bold leading-tight text-expense">{formatKurus(overview.spent)}</p>{usedPct !== null && <p className="tnum mt-1 text-xs text-muted">Bütçenin %{usedPct}’i kullanıldı</p>}</Card>
        <Card aria-label="Kalan"><p className="text-sm text-muted">{overview.remaining < 0 ? 'Aşılan' : 'Kalan'}</p><p className={cx('tnum mt-2 text-[28px] font-bold leading-tight', overview.remaining < 0 && 'text-expense')}>{formatKurus(Math.abs(overview.remaining))}</p></Card>
      </div>

      {overNames.length > 0 && (
        <p role="status" className="rounded-lg border border-expense/30 px-4 py-3 text-sm text-expense">
          {overNames.length} kategoride limit aşıldı: {overNames.join(', ')}.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted">{hasOwn ? 'Kategori limitlerini düzenlemek için karttaki düğmeyi kullanın.' : 'Bu ay için kategori limiti belirlenmemiş. Varsayılan bütçe kullanılıyor.'}</p>
        <Button icon={Copy} onClick={() => (hasOwn ? setConfirmCopy(true) : copy())}>Geçen ayın bütçesini kopyala</Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {expenseCats.map((c) => {
          const limit = limitOf(c.id);
          const spent = spentBy.get(c.id) ?? 0;
          const status = limit > 0 ? budgetStatus(spent, limit) : null;
          const ratio = limit > 0 ? (spent / limit) * 100 : 0;
          return (
            <Card key={c.id} className="flex flex-col gap-4" aria-label={`${c.name} bütçesi`}>
              <header className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-3">
                  <CategoryBadge category={c} />
                  <h3 className="truncate text-base font-semibold">{c.name}</h3>
                </span>
                {status ? <Badge tone={TONE[status]}>{STATUS_LABEL[status]}</Badge> : <Badge tone="neutral">Limit yok</Badge>}
              </header>
              <dl className="grid grid-cols-3 gap-2 text-xs">
                <div><dt className="text-muted">Limit</dt><dd className="tnum mt-1 text-sm font-semibold">{limit > 0 ? formatKurus(limit) : '—'}</dd></div>
                <div><dt className="text-muted">Harcanan</dt><dd className="tnum mt-1 text-sm font-semibold">{formatKurus(spent)}</dd></div>
                <div><dt className="text-muted">{limit > 0 && spent > limit ? 'Aşılan' : 'Kalan'}</dt><dd className={cx('tnum mt-1 text-sm font-semibold', status === 'over' && 'text-expense')}>{limit > 0 ? formatKurus(Math.abs(limit - spent)) : '—'}</dd></div>
              </dl>
              <ProgressBar value={ratio} tone={status ? BAR[status] : 'primary'} label={`${c.name} bütçe kullanımı`} />
              {(spent > 0 || prevSpentBy.has(c.id)) && <p className="text-xs text-muted">{changeLabel(spent, prevSpentBy.get(c.id) ?? 0)}</p>}
              <Button className="mt-auto self-start" icon={limit > 0 ? Pencil : Plus} onClick={() => setEditing(c)}>{limit > 0 ? 'Limiti düzenle' : 'Limit belirle'}</Button>
            </Card>
          );
        })}
      </div>

      {editing && <LimitModal category={editing} month={month} current={limitOf(editing.id)} onClose={() => setEditing(null)} />}
      {confirmCopy && (
        <ConfirmDialog
          title="Bütçeyi kopyala"
          message={`${monthLabel(month)} için belirlediğiniz limitlerin yerine ${monthLabel(prev)} limitleri kullanılacak.`}
          confirmLabel="Kopyala"
          danger={false}
          onCancel={() => setConfirmCopy(false)}
          onConfirm={() => { setConfirmCopy(false); copy(); }}
        />
      )}
    </div>
  );
}
