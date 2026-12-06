import type { AppData, Transaction } from '../data/types.ts';
import { budgetOverview, summarize } from './calc.ts';
import { daysInMonth, monthOf, shiftMonth, todayStr } from './date.ts';
import { formatKurus } from './money.ts';

export type InsightTone = 'bad' | 'warn' | 'info' | 'good';

export interface Insight {
  id: string;
  tone: InsightTone;
  title: string;
  text: string;
}

const HISTORY_MONTHS = 3;
const ORDER: Record<InsightTone, number> = { bad: 0, warn: 1, info: 2, good: 3 };

/** Expenses of `month` up to and including `day`, optionally for one category. */
export function spentThroughDay(txs: Transaction[], month: string, day: number, categoryId?: string): number {
  const last = `${month}-${String(day).padStart(2, '0')}`;
  let sum = 0;
  for (const t of txs) {
    if (t.type !== 'expense' || monthOf(t.date) !== month || t.date > last) continue;
    if (categoryId !== undefined && t.categoryId !== categoryId) continue;
    sum += t.amountKurus;
  }
  return sum;
}

/**
 * Expected spending for the whole of `month`, as of `today` (which must be in that month).
 * Built from earlier months, so a rent paid on the 2nd is not extrapolated:
 *  - additive: spent so far plus what earlier months still spent after the same day, but never
 *    more than the usual monthly total (a bill paid early this month is not paid twice);
 *  - pace: usual total scaled by how far ahead of the usual pace this month is, once a fair share
 *    of the usual spending normally lands by this day.
 * Without history it falls back to a straight-line pace.
 */
export function projectMonthEnd(txs: Transaction[], month: string, today: string, categoryId?: string): number | null {
  if (monthOf(today) !== month) return null;
  const day = Number(today.slice(8, 10));
  const spent = spentThroughDay(txs, month, day, categoryId);
  const totals: number[] = [];
  const sameDay: number[] = [];
  for (let i = 1; i <= HISTORY_MONTHS; i++) {
    const m = shiftMonth(month, -i);
    const total = spentThroughDay(txs, m, daysInMonth(m), categoryId);
    if (total === 0) continue;
    totals.push(total);
    sameDay.push(spentThroughDay(txs, m, Math.min(day, daysInMonth(m)), categoryId));
  }
  if (totals.length === 0) return day >= 5 ? (spent / day) * daysInMonth(month) : null;
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const avgTotal = avg(totals);
  const avgSameDay = avg(sameDay);
  const additive = Math.min(spent + Math.max(0, avgTotal - avgSameDay), Math.max(avgTotal, spent));
  const pace = avgSameDay >= avgTotal * 0.2 ? (avgTotal * spent) / avgSameDay : 0;
  return Math.max(spent, additive, pace);
}

const nameOf = (data: Pick<AppData, 'categories'>, id: string): string => data.categories.find((c) => c.id === id)?.name ?? 'Silinmiş kategori';

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function buildInsights(
  data: Pick<AppData, 'transactions' | 'categories' | 'budgets' | 'settings'>,
  month: string,
  today = todayStr()
): Insight[] {
  const txs = data.transactions;
  const isCurrent = monthOf(today) === month;
  const day = isCurrent ? Number(today.slice(8, 10)) : daysInMonth(month);
  const cur = summarize(txs, month);
  const out: Insight[] = [];
  if (cur.expense === 0 && cur.income === 0) return out;

  // 1. Whole-month budget outlook.
  const overview = budgetOverview(data.budgets, month, cur.expense, data.settings.defaultBudgetKurus);
  if (overview.limit > 0) {
    const proj = isCurrent ? projectMonthEnd(txs, month, today) : null;
    if (overview.spent > overview.limit) {
      out.push({ id: 'budget-over', tone: 'bad', title: 'Aylık bütçe aşıldı', text: `${formatKurus(overview.spent - overview.limit)} fazla harcadınız (bütçe ${formatKurus(overview.limit)}).` });
    } else if (proj !== null && proj > overview.limit) {
      out.push({ id: 'budget-proj', tone: 'bad', title: 'Ay sonu tahmini bütçeyi aşıyor', text: `Bu hızla ay sonunda yaklaşık ${formatKurus(proj)} harcamış olacaksınız; bütçeniz ${formatKurus(overview.limit)}.` });
    } else if (proj !== null && proj >= overview.limit * 0.9) {
      out.push({ id: 'budget-proj', tone: 'warn', title: 'Ay sonu tahmini bütçeye çok yakın', text: `Tahmini ay sonu harcaması ${formatKurus(proj)}, bütçeniz ${formatKurus(overview.limit)}.` });
    } else if (proj !== null) {
      out.push({ id: 'budget-proj', tone: 'good', title: 'Bütçe yolunda', text: `Tahmini ay sonu harcaması ${formatKurus(proj)}; bütçenin %${Math.round((proj / overview.limit) * 100)}’i.` });
    }
  }

  // 2. Category budgets: already over, or on pace to go over.
  const catAlerts: { overshoot: number; insight: Insight }[] = [];
  for (const b of data.budgets.filter((x) => x.month === month)) {
    const spent = spentThroughDay(txs, month, daysInMonth(month), b.categoryId);
    const name = nameOf(data, b.categoryId);
    if (spent > b.limitKurus) {
      catAlerts.push({ overshoot: spent - b.limitKurus, insight: { id: `cat-over-${b.categoryId}`, tone: 'bad', title: `${name} bütçesi aşıldı`, text: `${formatKurus(spent - b.limitKurus)} fazla harcadınız (limit ${formatKurus(b.limitKurus)}).` } });
      continue;
    }
    const proj = isCurrent ? projectMonthEnd(txs, month, today, b.categoryId) : null;
    if (proj !== null && proj > b.limitKurus) {
      catAlerts.push({ overshoot: proj - b.limitKurus, insight: { id: `cat-proj-${b.categoryId}`, tone: 'warn', title: `${name} bütçesini aşabilir`, text: `Tahmini ay sonu ${formatKurus(proj)}, limit ${formatKurus(b.limitKurus)}.` } });
    }
  }
  catAlerts.sort((a, b) => b.overshoot - a.overshoot);
  out.push(...catAlerts.slice(0, 3).map((a) => a.insight));

  // 3. Categories well above their usual level at the same point of the month.
  const anomalies: { diff: number; insight: Insight }[] = [];
  for (const id of new Set(txs.filter((t) => t.type === 'expense' && monthOf(t.date) === month).map((t) => t.categoryId))) {
    const spent = spentThroughDay(txs, month, day, id);
    const past = Array.from({ length: HISTORY_MONTHS }, (_, i) => shiftMonth(month, -(i + 1)))
      .map((m) => ({ total: spentThroughDay(txs, m, daysInMonth(m), id), same: spentThroughDay(txs, m, Math.min(day, daysInMonth(m)), id) }))
      .filter((p) => p.total > 0);
    if (past.length < 2) continue;
    const avg = past.reduce((s, p) => s + p.same, 0) / past.length;
    const diff = spent - avg;
    if (avg > 0 && spent > avg * 1.5 && diff >= 20000) {
      anomalies.push({ diff, insight: { id: `anomaly-${id}`, tone: 'warn', title: `${nameOf(data, id)} harcaması yüksek`, text: `Şimdiye kadar ${formatKurus(spent)}; önceki aylarda aynı günde ortalama ${formatKurus(Math.round(avg))} (%${Math.round((diff / avg) * 100)} fazla).` } });
    }
  }
  anomalies.sort((a, b) => b.diff - a.diff);
  out.push(...anomalies.slice(0, 2).map((a) => a.insight));

  // 4. One unusually large expense.
  const sixAgo = shiftMonth(month, -6);
  const recent = txs.filter((t) => t.type === 'expense' && monthOf(t.date) >= sixAgo && monthOf(t.date) <= month);
  const typical = median(recent.map((t) => t.amountKurus));
  const last = `${month}-${String(day).padStart(2, '0')}`;
  // Rent and other regular big payments repeat every month; only flag one with no similar earlier payment.
  const repeats = (t: Transaction) =>
    txs.some((o) => o.id !== t.id && o.type === 'expense' && o.categoryId === t.categoryId && monthOf(o.date) < month && o.amountKurus >= t.amountKurus * 0.7);
  const big = txs
    .filter((t) => t.type === 'expense' && monthOf(t.date) === month && t.date <= last && !t.recurring && !t.recurringOf && !repeats(t))
    .sort((a, b) => b.amountKurus - a.amountKurus)[0];
  if (big && recent.length >= 8 && big.amountKurus >= typical * 4 && big.amountKurus >= 100000 && !out.some((i) => i.id === `anomaly-${big.categoryId}`)) {
    out.push({ id: 'big-expense', tone: 'info', title: 'Olağandışı büyük harcama', text: `${big.note || nameOf(data, big.categoryId)}: ${formatKurus(big.amountKurus)}, tipik bir harcamanın çok üstünde.` });
  }

  // 5. Overall balance.
  if (cur.income > 0 && cur.balance < 0) {
    out.push({ id: 'deficit', tone: 'bad', title: 'Giderler geliri aştı', text: `Bu ay ${formatKurus(-cur.balance)} açık var.` });
  } else if (cur.savingsRate !== null && cur.savingsRate >= 0.2) {
    out.push({ id: 'saving', tone: 'good', title: `Tasarruf oranınız %${Math.round(cur.savingsRate * 100)}`, text: `${formatKurus(cur.balance)} biriktirdiniz.` });
  }

  return out.sort((a, b) => ORDER[a.tone] - ORDER[b.tone]).slice(0, 5);
}
