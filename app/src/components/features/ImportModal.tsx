import { useMemo, useRef, useState } from 'react';
import { FileUp } from 'lucide-react';
import { useStore } from '../../state/store.tsx';
import { useUi } from '../../state/ui.tsx';
import { PAYMENT_FOR_ACCOUNT } from '../../data/accounts.ts';
import type { TxType } from '../../data/types.ts';
import { createCategorizer, normalize } from '../../lib/categorize.ts';
import { parseStatement } from '../../lib/statement.ts';
import { formatKurus } from '../../lib/money.ts';
import { monthOf, shortDate } from '../../lib/date.ts';
import { Modal } from '../ui/Modal.tsx';
import { Badge, Button, Field, cx } from '../ui/primitives.tsx';

const MAX_ROWS = 1000;

interface Row {
  key: number;
  include: boolean;
  date: string;
  type: TxType;
  amountKurus: number;
  note: string;
  categoryId: string;
  duplicate: boolean;
}

/** Turkish bank exports are often Windows-1254; fall back to it when the bytes are not valid UTF-8. */
async function readText(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1254').decode(bytes);
  }
}

export function ImportModal({ onClose }: { onClose: () => void }) {
  const store = useStore();
  const { notify, setMonth } = useUi();
  const { accounts, categories, transactions } = store.data;
  const targets = accounts.filter((a) => a.currency === 'TRY');
  const [accountId, setAccountId] = useState(targets[0]?.id ?? '');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [info, setInfo] = useState<{ file: string; skipped: number } | null>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const guess = useMemo(() => createCategorizer(transactions, categories), [transactions, categories]);
  const fallback = (type: TxType): string => {
    const preferred = categories.find((c) => c.id === (type === 'expense' ? 'diger-gider' : 'diger-gelir'));
    return (preferred ?? categories.find((c) => c.type === type))?.id ?? '';
  };

  const load = async (file: File) => {
    setBusy(true);
    setError(undefined);
    setRows(null);
    try {
      const result = parseStatement(await readText(file));
      if (result.error) return setError(result.error);
      if (result.rows.length > MAX_ROWS) return setError(`Tek seferde en fazla ${MAX_ROWS} işlem aktarılabilir; dosyada ${result.rows.length} var. Dosyayı bölün.`);
      const existing = new Set(transactions.filter((t) => t.accountId === accountId).map((t) => `${t.date}|${t.type}|${t.amountKurus}|${normalize(t.note)}`));
      setRows(
        result.rows.map((r, i) => {
          const duplicate = existing.has(`${r.date}|${r.type}|${r.amountKurus}|${normalize(r.note)}`);
          return { ...r, key: i, duplicate, include: !duplicate, categoryId: guess(r.note, r.type) ?? fallback(r.type) };
        })
      );
      setInfo({ file: file.name, skipped: result.skipped });
    } catch {
      setError('Dosya okunamadı.');
    } finally {
      setBusy(false);
    }
  };

  const chosen = rows?.filter((r) => r.include) ?? [];
  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs && rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const submit = () => {
    const account = accounts.find((a) => a.id === accountId);
    if (!account || chosen.length === 0) return;
    const n = store.addTransactions(
      chosen.map((r) => ({
        type: r.type, amountKurus: r.amountKurus, accountId, categoryId: r.categoryId, date: r.date,
        paymentMethod: PAYMENT_FOR_ACCOUNT[account.type], note: r.note, recurring: false,
      }))
    );
    setMonth(monthOf(chosen.reduce((m, r) => (r.date > m ? r.date : m), chosen[0].date)));
    notify(`${n} işlem içe aktarıldı.`);
    onClose();
  };

  return (
    <Modal
      title="Banka Ekstresi İçe Aktar"
      width={760}
      onClose={onClose}
      footer={
        <>
          <span className="flex-1" />
          <Button onClick={onClose}>Vazgeç</Button>
          <Button variant="primary" onClick={submit} disabled={chosen.length === 0}>
            {chosen.length > 0 ? `${chosen.length} işlemi içe aktar` : 'İçe aktar'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {targets.length === 0 ? (
          <p className="text-muted">İçe aktarma için Türk lirası bir hesap gerekli. Hesaplar sayfasından ekleyin.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Aktarılacak hesap" htmlFor="imp-account">
              <select id="imp-account" className="field-ctl" value={accountId} onChange={(e) => { setAccountId(e.target.value); setRows(null); setInfo(null); }}>
                {targets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
            <Field label="CSV dosyası" htmlFor="imp-file" hint="Tarih, Açıklama ve Tutar (ya da Borç / Alacak) sütunları aranır.">
              <input
                ref={input}
                id="imp-file"
                data-autofocus
                type="file"
                accept=".csv,.txt,text/csv"
                className="field-ctl file:mr-3 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-primary"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) void load(f); }}
              />
            </Field>
          </div>
        )}

        {busy && <p className="text-muted" role="status">Dosya okunuyor…</p>}
        {error && <p role="alert" className="rounded-ctl bg-expense/10 p-3 text-sm font-medium text-expense">{error}</p>}

        {rows && info && (
          <>
            <p className="text-xs text-muted" role="status">
              {info.file}: {rows.length} işlem bulundu
              {rows.some((r) => r.duplicate) && `, ${rows.filter((r) => r.duplicate).length} tanesi zaten kayıtlı görünüyor (işaretsiz bırakıldı)`}
              {info.skipped > 0 && `, ${info.skipped} satır okunamadı`}. Kategorileri kontrol edip içe aktarın.
            </p>
            <div className="max-h-[46dvh] overflow-auto rounded-ctl border border-line">
              <table className="w-full min-w-[620px] text-sm">
                <thead className="sticky top-0 bg-card text-left text-xs text-muted">
                  <tr className="border-b border-line">
                    <th scope="col" className="w-10 px-3 py-2">
                      <input
                        type="checkbox"
                        aria-label="Tümünü seç"
                        checked={rows.length > 0 && rows.every((r) => r.include)}
                        onChange={(e) => setRows(rows.map((r) => ({ ...r, include: e.target.checked })))}
                        className="h-4 w-4 accent-[var(--primary)]"
                      />
                    </th>
                    <th scope="col" className="w-28 px-3 py-2 font-medium">Tarih</th>
                    <th scope="col" className="px-3 py-2 font-medium">Açıklama</th>
                    <th scope="col" className="w-44 px-3 py-2 font-medium">Kategori</th>
                    <th scope="col" className="w-32 px-3 py-2 text-right font-medium">Tutar</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.key} className={cx('border-b border-line last:border-0', !r.include && 'opacity-50')}>
                      <td className="px-3 py-2">
                        <input type="checkbox" aria-label={`${r.note || 'İşlem'} satırını seç`} checked={r.include} onChange={(e) => update(r.key, { include: e.target.checked })} className="h-4 w-4 accent-[var(--primary)]" />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-muted">{shortDate(r.date)}</td>
                      <td className="max-w-0 px-3 py-2">
                        <span className="flex items-center gap-2">
                          <span className="truncate" title={r.note}>{r.note || '—'}</span>
                          {r.duplicate && <Badge tone="warn">Zaten var</Badge>}
                        </span>
                      </td>
                      <td className="px-3 py-1">
                        <select aria-label="Kategori" className="field-ctl h-9" value={r.categoryId} onChange={(e) => update(r.key, { categoryId: e.target.value })}>
                          {categories.filter((c) => c.type === r.type).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </td>
                      <td className={cx('tnum whitespace-nowrap px-3 py-2 text-right font-semibold', r.type === 'income' ? 'text-income' : 'text-expense')}>
                        {r.type === 'income' ? '+' : '−'}{formatKurus(r.amountKurus)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {!rows && !error && !busy && (
          <div className="flex items-start gap-3 rounded-ctl bg-subtle p-3 text-xs text-muted">
            <FileUp size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p>Bankanızın internet şubesinden hesap hareketlerini CSV olarak indirip seçin. Dosya yalnızca bu tarayıcıda okunur, hiçbir yere gönderilmez. Kategoriler açıklamadan tahmin edilir; aktarmadan önce değiştirebilirsiniz.</p>
          </div>
        )}
      </div>
    </Modal>
  );
}
