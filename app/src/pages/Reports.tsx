import { useMemo, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarDays, Flame, Receipt, Tag } from 'lucide-react';
import { useStore } from '../state/store.tsx';
import { useUi } from '../state/ui.tsx';
import { netWorthHistory } from '../data/accounts.ts';
import { WEEKDAY_SHORT, averageExpense, averageIncome, averageNet, incomeDays, smallestExpense, bestSavingsMonth, biggestIncome, busiestCategory, monthlyAverage, noSpendDays, overLimitHistory, peakSpendDay, peakExpenseMonth, savingMonthsCount, savingsRate, spendByWeekday, topExpenses, trend } from '../lib/calc.ts';
import { daysInMonth, lastNMonths, longDate, monthOf, monthShort, shiftMonth, todayStr } from '../lib/date.ts';
import { formatCompactKurus, formatKurus } from '../lib/money.ts';
import { Card, CardHeader, EmptyState, Segmented, cx } from '../components/ui/primitives.tsx';
import { CategoryLabel, ChartTooltip, useCategoryMap } from '../components/features/shared.tsx';

type Period = 3 | 6 | 12;
const AXIS_TICK = { fill: 'var(--muted)', fontSize: 12 };

function Highlight({ icon: Icon, title, value, sub }: { icon: typeof Tag; title: string; value: string; sub: string }) {
  return (
    <Card className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-medium text-muted">{title}</h3>
        <span className="grid h-8 w-8 place-items-center rounded-ctl bg-subtle text-muted"><Icon size={16} aria-hidden="true" /></span>
      </div>
      <p className="tnum text-2xl font-bold leading-tight">{value}</p>
      <p className="truncate text-xs text-muted">{sub}</p>
    </Card>
  );
}

export default function Reports() {
  const { data } = useStore();
  const { month } = useUi();
  const cats = useCategoryMap();
  const [period, setPeriod] = useState<Period>(6);
  const today = todayStr();

  const view = useMemo(() => {
    const months = lastNMonths(month, period);
    const prevMonths = lastNMonths(shiftMonth(month, -period), period);
    const inPeriod = new Set(months);
    const inPrev = new Set(prevMonths);
    const expenses = data.transactions.filter((t) => t.type === 'expense');

    const sum = (set: Set<string>) => {
      const m = new Map<string, number>();
      for (const t of expenses) if (set.has(monthOf(t.date))) m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + t.amountKurus);
      return m;
    };
    const cur = sum(inPeriod);
    const prev = sum(inPrev);
    const total = [...cur.values()].reduce((a, b) => a + b, 0);
    const rows = [...cur.entries()]
      .map(([id, amount]) => ({ id, amount, before: prev.get(id) ?? 0, pct: total > 0 ? Math.round((amount / total) * 100) : 0 }))
      .sort((a, b) => b.amount - a.amount);

    const periodExpenses = expenses.filter((t) => inPeriod.has(monthOf(t.date)));
    const biggest = periodExpenses.reduce<(typeof periodExpenses)[number] | null>((m, t) => (m === null || t.amountKurus > m.amountKurus ? t : m), null);

    // Days elapsed in the period: up to today when the period includes the current month.
    const start = `${months[0]}-01`;
    const endMonth = months[months.length - 1];
    const end = monthOf(today) === endMonth ? today : `${endMonth}-${String(daysInMonth(endMonth)).padStart(2, '0')}`;
    const days = Math.max(1, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 86_400_000) + 1);

    return { series: trend(data.transactions, month, period), rows, total, top: rows[0], biggest, avgDaily: Math.round(total / days), calm: noSpendDays(data.transactions, start, end), peakDay: peakSpendDay(data.transactions, start, end), avgExpense: averageExpense(data.transactions, start, end), busiest: busiestCategory(data.transactions, start, end), topIncome: biggestIncome(data.transactions, start, end), avgIncome: averageIncome(data.transactions, start, end), incomeDayCount: incomeDays(data.transactions, start, end), smallest: smallestExpense(data.transactions, start, end) };
  }, [data.transactions, month, period, today]);

  const worth = useMemo(
    () => netWorthHistory(data, lastNMonths(month, period)).map((p) => ({ label: monthShort(p.month), 'Net varlık': p.kurus })),
    [data, month, period]
  );
  const weekdays = useMemo(
    () => spendByWeekday(data.transactions, lastNMonths(month, period), today).map((w) => ({ label: WEEKDAY_SHORT[w.weekday], "Günlük ortalama": w.average })),
    [data.transactions, month, period, today]
  );
  const biggestFive = useMemo(() => topExpenses(data.transactions, lastNMonths(month, period), 5), [data.transactions, month, period]);
  const overHistory = useMemo(() => overLimitHistory(data.transactions, data.budgets, lastNMonths(month, period)).reverse(), [data.transactions, data.budgets, month, period]);
  const peakDay = weekdays.reduce((best, w) => (w["Günlük ortalama"] > best["Günlük ortalama"] ? w : best), weekdays[0]);
  const worthChange = worth.length > 1 ? worth[worth.length - 1]['Net varlık'] - worth[0]['Net varlık'] : 0;
  const chart = view.series.map((s) => ({ label: monthShort(s.month), Gelir: s.income, Gider: s.expense, 'Net birikim': s.net }));
  const rate = savingsRate(view.series);
  const peakMonth = peakExpenseMonth(view.series);
  const bestMonth = bestSavingsMonth(view.series);
  const avgNet = averageNet(view.series);
  const savedMonths = savingMonthsCount(view.series);
  const empty = view.total === 0 && view.series.every((s) => s.income === 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted">{`${monthShort(view.series[0].month)} – ${monthShort(month)} dönemi`}</p>
        <Segmented
          label="Dönem"
          value={String(period) as '3' | '6' | '12'}
          onChange={(v) => setPeriod(Number(v) as Period)}
          options={[{ value: '3', label: '3 Ay' }, { value: '6', label: '6 Ay' }, { value: '12', label: '12 Ay' }]}
        />
      </div>

      {empty ? (
        <Card><EmptyState icon={Receipt} title="Bu dönemde veri yok" text="Seçtiğiniz dönemde işlem bulunmuyor. Farklı bir ay veya dönem seçin." /></Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Highlight
              icon={Tag}
              title="En Çok Harcanan Kategori"
              value={view.top ? cats.get(view.top.id)?.name ?? 'Silinmiş kategori' : '—'}
              sub={view.top ? `${formatKurus(view.top.amount)} · toplam giderin %${view.top.pct}` : 'Gider yok'}
            />
            <Highlight
              icon={Flame}
              title="En Yüksek Tek Harcama"
              value={view.biggest ? formatKurus(view.biggest.amountKurus) : '—'}
              sub={view.biggest ? `${cats.get(view.biggest.categoryId)?.name ?? ''} · ${longDate(view.biggest.date)}` : 'Gider yok'}
            />
            <Highlight icon={CalendarDays} title="Günlük Ortalama Gider" value={formatKurus(view.avgDaily)} sub={`Aylık ort. ${formatKurus(monthlyAverage(view.total, period))} · ${period} aylık toplam ${formatKurus(view.total)}`} />
          </div>

          {peakMonth && (
            <p className="tnum text-sm text-muted">
              En çok harcanan ay: {monthShort(peakMonth.month)} · {formatKurus(peakMonth.expense)}
            </p>
          )}
          {bestMonth && (
            <p className="tnum text-sm text-muted">
              En çok biriktirilen ay: {monthShort(bestMonth.month)} · {formatKurus(bestMonth.net)}
            </p>
          )}
          <p className="tnum text-sm text-muted">
            Birikim yapılan ay: {savedMonths} / {view.series.length}
          </p>
          <p className="tnum text-sm text-muted">
            Harcamasız gün: {view.calm.free} / {view.calm.total}{view.calm.streak > 1 && ` · en uzun seri: ${view.calm.streak} gün`}
          </p>
          {view.peakDay && (
            <p className="tnum text-sm text-muted">
              En çok harcanan gün: {longDate(view.peakDay.date)} · {formatKurus(view.peakDay.kurus)}
            </p>
          )}
          {view.avgExpense && (
            <p className="tnum text-sm text-muted">
              Ortalama harcama: {formatKurus(view.avgExpense.kurus)} · {view.avgExpense.count} işlem
            </p>
          )}
          {view.smallest && (
            <p className="tnum text-sm text-muted">
              En küçük harcama: {longDate(view.smallest.date)} · {formatKurus(view.smallest.kurus)}
            </p>
          )}
          {view.busiest && (
            <p className="tnum text-sm text-muted">
              En sık harcanan kategori: {cats.get(view.busiest.categoryId)?.name ?? 'Silinmiş kategori'} · {view.busiest.count} işlem
            </p>
          )}
          {view.topIncome && (
            <p className="tnum text-sm text-muted">
              En büyük gelir: {longDate(view.topIncome.date)} · {formatKurus(view.topIncome.kurus)}
            </p>
          )}
          {view.avgIncome && (
            <p className="tnum text-sm text-muted">
              Ortalama gelir: {formatKurus(view.avgIncome.kurus)} · {view.avgIncome.count} işlem
            </p>
          )}
          {view.incomeDayCount > 0 && (
            <p className="tnum text-sm text-muted">
              Gelir gelen gün: {view.incomeDayCount} gün
            </p>
          )}
          {avgNet !== null && (
            <p className="tnum text-sm text-muted">
              Aylık ortalama birikim: {avgNet < 0 ? '−' : ''}{formatKurus(Math.abs(avgNet))}
            </p>
          )}

          <Card aria-labelledby="rp-trend">
            <CardHeader id="rp-trend" title="Gelir, Gider ve Net Birikim" />
            <div role="img" aria-label="Gelir, gider ve net birikim trend grafiği" className="h-[320px] min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chart} margin={{ top: 4, right: 8, left: 0, bottom: 0 }} barGap={4}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS_TICK} interval={0} />
                  <YAxis tickFormatter={formatCompactKurus} tickLine={false} axisLine={false} width={64} tick={AXIS_TICK} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--subtle)' }} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: 'var(--muted)', paddingTop: 8 }} />
                  <Bar dataKey="Gelir" fill="var(--income)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
                  <Bar dataKey="Gider" fill="var(--expense)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
                  <Line dataKey="Net birikim" stroke="var(--primary)" strokeWidth={2} dot={{ r: 3, fill: 'var(--primary)' }} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            {rate !== null && (
              <p className="mt-2 text-sm text-muted">
                Dönem boyunca gelirinizin <span className={cx('tnum font-medium', rate >= 0 ? 'text-income' : 'text-expense')}>%{Math.abs(rate)}</span>{rate >= 0 ? '’ini biriktirdiniz.' : '’ini aşan harcama yaptınız.'}
              </p>
            )}
          </Card>

          <Card aria-labelledby="rp-worth">
            <CardHeader id="rp-worth" title="Net Varlık Geçmişi" />
            <div role="img" aria-label="Ay sonlarına göre net varlık grafiği" className="h-[240px] min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={worth} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS_TICK} interval={0} />
                  <YAxis tickFormatter={formatCompactKurus} tickLine={false} axisLine={false} width={64} tick={AXIS_TICK} />
                  <Tooltip content={<ChartTooltip />} />
                  <Area dataKey="Net varlık" stroke="var(--primary)" strokeWidth={2} fill="var(--primary)" fillOpacity={0.12} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <p className="tnum mt-2 text-sm font-medium">
              Dönem boyunca <span className={worthChange >= 0 ? 'text-income' : 'text-expense'}>{worthChange >= 0 ? '+' : '−'}{formatKurus(Math.abs(worthChange))}</span>
            </p>
            <p className="mt-1 text-xs text-muted">Ay sonu bakiyeleri, Ayarlar’daki güncel kurlarla hesaplanır.</p>
          </Card>

          <Card aria-labelledby="rp-weekday">
            <CardHeader id="rp-weekday" title="Haftanın Günlerine Göre Harcama" />
            <div role="img" aria-label="Haftanın günlerine göre ortalama günlük gider grafiği" className="h-[220px] min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekdays} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS_TICK} interval={0} />
                  <YAxis tickFormatter={formatCompactKurus} tickLine={false} axisLine={false} width={64} tick={AXIS_TICK} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--subtle)" }} />
                  <Bar dataKey="Günlük ortalama" fill="var(--expense)" radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {peakDay["Günlük ortalama"] > 0 && (
              <p className="mt-2 text-sm text-muted">
                En pahalı gün <span className="font-medium text-[var(--text)]">{peakDay.label}</span>: ortalama <span className="tnum font-medium text-[var(--text)]">{formatKurus(peakDay["Günlük ortalama"])}</span>.
              </p>
            )}
          </Card>

          <Card aria-labelledby="rp-top">
            <CardHeader id="rp-top" title="En Büyük Harcamalar" />
            <ol className="divide-y divide-line">
              {biggestFive.map((t) => (
                <li key={t.id} className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm">
                  <div className="min-w-0">
                    <CategoryLabel category={cats.get(t.categoryId)} />
                    <p className="truncate text-xs text-muted">{longDate(t.date)}{t.note ? ` · ${t.note}` : ''}</p>
                  </div>
                  <span className="tnum shrink-0 font-medium text-expense">{formatKurus(t.amountKurus)}</span>
                </li>
              ))}
            </ol>
          </Card>

          <Card aria-labelledby="rp-over">
            <CardHeader id="rp-over" title="Bütçe Aşım Geçmişi" />
            <ul className="divide-y divide-line">
              {overHistory.map((h) => (
                <li key={h.month} className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm">
                  <span>{monthShort(h.month)}</span>
                  <span className={cx('tnum font-medium', h.count > 0 ? 'text-expense' : 'text-muted')}>{h.count > 0 ? `${h.count} kategori aşıldı` : 'Aşım yok'}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card aria-labelledby="rp-cat">
            <CardHeader id="rp-cat" title="Kategori Karşılaştırma" />
            <div>
              <table className="w-full table-fixed text-sm">
                <colgroup><col /><col className="w-[120px] sm:w-[140px]" /><col className="hidden w-[140px] sm:table-column" /><col className="w-[72px] sm:w-[96px]" /><col className="hidden w-[72px] md:table-column" /><col className="hidden w-[130px] lg:table-column" /></colgroup>
                <thead>
                  <tr className="border-b border-line text-left text-xs text-muted">
                    <th scope="col" className="px-3 py-3 font-medium">Kategori</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium">Bu dönem</th>
                    <th scope="col" className="hidden px-3 py-3 text-right font-medium sm:table-cell">Önceki dönem</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium">Değişim</th>
                    <th scope="col" className="hidden px-3 py-3 text-right font-medium md:table-cell">Pay</th>
                    <th scope="col" className="hidden px-3 py-3 text-right font-medium lg:table-cell">Aylık ort.</th>
                  </tr>
                </thead>
                <tbody>
                  {view.rows.map((r) => {
                    const change = r.before > 0 ? Math.round(((r.amount - r.before) / r.before) * 100) : null;
                    return (
                      <tr key={r.id} className="h-12 border-b border-line last:border-0 hover:bg-subtle">
                        <td className="px-3"><CategoryLabel category={cats.get(r.id)} /></td>
                        <td className="tnum px-3 text-right font-medium">{formatKurus(r.amount)}</td>
                        <td className="tnum hidden px-3 text-right text-muted sm:table-cell">{r.before > 0 ? formatKurus(r.before) : '—'}</td>
                        <td className={cx('tnum px-3 text-right font-medium', change === null ? 'text-muted' : change > 0 ? 'text-expense' : change < 0 ? 'text-income' : 'text-muted')}>
                          {change === null ? '—' : `${change > 0 ? '+' : change < 0 ? '−' : ''}%${Math.abs(change)}`}
                        </td>
                        <td className="tnum hidden px-3 text-right text-muted md:table-cell">%{r.pct}</td>
                        <td className="tnum hidden px-3 text-right text-muted lg:table-cell">{formatKurus(monthlyAverage(r.amount, period))}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
