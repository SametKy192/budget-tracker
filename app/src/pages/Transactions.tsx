import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FileUp, Search, SearchX, Trash2, X } from 'lucide-react';
import { useStore } from '../state/store.tsx';
import { useUi } from '../state/ui.tsx';
import { PAYMENT_LABELS, type Transaction, type TxType } from '../data/types.ts';
import { sortTransactions } from '../lib/calc.ts';
import { daysInMonth, monthLabel, todayStr } from '../lib/date.ts';
import { formatKurus } from '../lib/money.ts';
import { Button, Card, EmptyState, IconButton, Segmented, cx } from '../components/ui/primitives.tsx';
import { ConfirmDialog } from '../components/ui/Modal.tsx';
import { ImportModal } from '../components/features/ImportModal.tsx';
import { TransactionsView, type SortKey, type SortState } from '../components/features/TransactionsView.tsx';
import { Receipt } from 'lucide-react';

const PAGE_SIZE = 20;

interface Filters {
  q: string;
  type: 'all' | TxType;
  categoryId: string;
  accountId: string;
  from: string;
  to: string;
}
const EMPTY: Filters = { q: '', type: 'all', categoryId: 'all', accountId: 'all', from: '', to: '' };

// Cells starting with = + - @ are formulas in Excel/Sheets; prefix them so they stay text.
function csvCell(v: string): string {
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return /[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export default function Transactions() {
  const store = useStore();
  const { data } = store;
  const { month, notify, openAddTransaction, openEditTransaction } = useUi();
  const today = todayStr();

  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [sort, setSort] = useState<SortState>({ key: 'date', dir: 'desc' });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState(false);
  const [importing, setImporting] = useState(false);

  const categories = new Map(data.categories.map((c) => [c.id, c]));
  const customRange = filters.from !== '' || filters.to !== '';
  const from = customRange ? filters.from || '0000-01-01' : `${month}-01`;
  const to = customRange ? filters.to || '9999-12-31' : `${month}-${String(daysInMonth(month)).padStart(2, '0')}`;
  const dirty = JSON.stringify(filters) !== JSON.stringify(EMPTY);

  const filtered = useMemo(() => {
    const q = filters.q.trim().toLocaleLowerCase('tr-TR');
    const list = data.transactions.filter((t) => {
      if (t.date < from || t.date > to) return false;
      if (filters.type !== 'all' && t.type !== filters.type) return false;
      if (filters.categoryId !== 'all' && t.categoryId !== filters.categoryId) return false;
      if (filters.accountId !== 'all' && t.accountId !== filters.accountId) return false;
      if (!q) return true;
      const haystack = `${categories.get(t.categoryId)?.name ?? ''} ${t.note} ${formatKurus(t.amountKurus)} ${t.amountKurus / 100}`.toLocaleLowerCase('tr-TR');
      return haystack.includes(q);
    });
    return sortTransactions(list, sort.key, sort.dir);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.transactions, data.categories, filters, sort, from, to]);

  // Back to page 1 whenever the result set changes shape.
  useEffect(() => {
    setPage(1);
    setSelected(new Set());
  }, [filters, month, sort]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of filtered) (t.type === 'income' ? (income += t.amountKurus) : (expense += t.amountKurus));
    return { income, expense, net: income - expense };
  }, [filtered]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const onSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'desc' }));

  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setFilters((f) => ({ ...f, [k]: v }));

  const deleteMany = (ids: string[]) => {
    const removed = store.deleteTransactions(ids);
    setSelected(new Set());
    notify(`${removed.length} işlem silindi.`, { action: { label: 'Geri al', run: () => store.restoreTransactions(removed) } });
  };

  const exportCsv = () => {
    const head = ['Tarih', 'Tür', 'Kategori', 'Açıklama', 'Hesap', 'Ödeme Yöntemi', 'Tutar'];
    const lines = filtered.map((t: Transaction) =>
      [t.date, t.type === 'income' ? 'Gelir' : 'Gider', categories.get(t.categoryId)?.name ?? '', t.note, data.accounts.find((a) => a.id === t.accountId)?.name ?? '', PAYMENT_LABELS[t.paymentMethod], (t.amountKurus / 100).toFixed(2).replace('.', ',')]
        .map(csvCell).join(';')
    );
    const blob = new Blob(['﻿' + [head.join(';'), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `islemler-${customRange ? 'filtreli' : month}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    notify(`${filtered.length} işlem CSV olarak indirildi.`);
  };

  const hasAny = data.transactions.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <Card aria-label="Filtreler">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-12">
          <div className="relative sm:col-span-2 xl:col-span-4">
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-3 text-muted" />
            <input
              type="search"
              aria-label="İşlem ara"
              placeholder="Kategori, not veya tutar ara…"
              className="field-ctl pl-9"
              value={filters.q}
              onChange={(e) => set('q', e.target.value)}
            />
          </div>
          <div className="sm:col-span-2 xl:col-span-3">
            <Segmented
              full
              label="İşlem türü"
              value={filters.type}
              onChange={(v) => set('type', v)}
              options={[{ value: 'all', label: 'Tümü' }, { value: 'income', label: 'Gelir' }, { value: 'expense', label: 'Gider' }]}
            />
          </div>
          <select aria-label="Kategori" className="field-ctl xl:col-span-3" value={filters.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
            <option value="all">Tüm kategoriler</option>
            <optgroup label="Gider">{data.categories.filter((c) => c.type === 'expense').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
            <optgroup label="Gelir">{data.categories.filter((c) => c.type === 'income').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
          </select>
          <select aria-label="Hesap" className="field-ctl xl:col-span-2" value={filters.accountId} onChange={(e) => set('accountId', e.target.value)}>
            <option value="all">Tüm hesaplar</option>
            {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <label className="flex items-center gap-2 text-xs text-muted xl:col-span-3">
            <span className="w-16 shrink-0">Başlangıç</span>
            <input type="date" className="field-ctl" value={filters.from} onChange={(e) => set('from', e.target.value)} />
          </label>
          <label className="flex items-center gap-2 text-xs text-muted xl:col-span-3">
            <span className="w-16 shrink-0">Bitiş</span>
            <input type="date" className="field-ctl" value={filters.to} onChange={(e) => set('to', e.target.value)} />
          </label>
          <div className="flex gap-2 sm:col-span-2 xl:col-span-6 xl:justify-end">
            <Button icon={X} onClick={() => setFilters(EMPTY)} disabled={!dirty}>Filtreleri temizle</Button>
            <Button icon={FileUp} onClick={() => setImporting(true)}>Ekstre aktar</Button>
            <Button icon={Download} onClick={exportCsv} disabled={filtered.length === 0}>CSV indir</Button>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted">
          {customRange ? 'Seçili tarih aralığı' : monthLabel(month)} · {filtered.length} işlem
        </p>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="!p-4"><p className="text-xs text-muted">Toplam Gelir</p><p className="tnum mt-1 text-xl font-bold text-income">{formatKurus(totals.income)}</p></Card>
        <Card className="!p-4"><p className="text-xs text-muted">Toplam Gider</p><p className="tnum mt-1 text-xl font-bold text-expense">{formatKurus(totals.expense)}</p></Card>
        <Card className="!p-4"><p className="text-xs text-muted">Net</p><p className="tnum mt-1 text-xl font-bold">{totals.net < 0 ? '−' : ''}{formatKurus(Math.abs(totals.net))}</p></Card>
      </div>

      <Card aria-label="İşlem listesi">
        {selected.size > 0 && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-ctl bg-subtle px-4 py-2" role="status">
            <span className="font-medium">{selected.size} işlem seçildi</span>
            <Button variant="danger" icon={Trash2} onClick={() => setConfirm(true)}>Seçilenleri sil</Button>
          </div>
        )}
        {!hasAny ? (
          <EmptyState icon={Receipt} title="Henüz işlem yok" text="İlk gelir veya giderinizi ekleyerek başlayın." action={<Button variant="primary" onClick={openAddTransaction}>İşlem Ekle</Button>} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="Sonuç bulunamadı"
            text="Seçtiğiniz filtrelere uyan işlem yok. Filtreleri değiştirmeyi veya temizlemeyi deneyin."
            action={<Button onClick={() => setFilters(EMPTY)} disabled={!dirty}>Filtreleri temizle</Button>}
          />
        ) : (
          <>
            <TransactionsView
              txs={rows}
              variant="full"
              today={today}
              sort={{ state: sort, onSort }}
              selection={{
                selected,
                toggle: (id) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; }),
                toggleAll: (checked) => setSelected(checked ? new Set(rows.map((r) => r.id)) : new Set()),
              }}
              onEdit={openEditTransaction}
              onDelete={(t) => deleteMany([t.id])}
            />
            <nav aria-label="Sayfalama" className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="tnum text-xs text-muted">
                {(current - 1) * PAGE_SIZE + 1}–{Math.min(current * PAGE_SIZE, filtered.length)} / {filtered.length}
              </p>
              <div className="flex items-center gap-2">
                <IconButton variant="secondary" icon={ChevronLeft} label="Önceki sayfa" disabled={current <= 1} onClick={() => setPage(current - 1)} />
                <span className={cx('tnum min-w-[72px] text-center text-sm')}>{current} / {pages}</span>
                <IconButton variant="secondary" icon={ChevronRight} label="Sonraki sayfa" disabled={current >= pages} onClick={() => setPage(current + 1)} />
              </div>
            </nav>
          </>
        )}
      </Card>

      {importing && <ImportModal onClose={() => setImporting(false)} />}

      {confirm && (
        <ConfirmDialog
          title="İşlemleri sil"
          message={`${selected.size} işlem silinecek. Silmeden sonra “Geri al” ile vazgeçebilirsiniz.`}
          confirmLabel="Sil"
          onCancel={() => setConfirm(false)}
          onConfirm={() => { setConfirm(false); deleteMany([...selected]); }}
        />
      )}
    </div>
  );
}
