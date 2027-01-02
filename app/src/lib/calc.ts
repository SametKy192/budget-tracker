import type { Budget, Category, Transaction } from '../data/types.ts';
import { addDays, daysInMonth, lastNMonths, monthOf, parseDate, todayStr } from './date.ts';

export interface MonthSummary {
  income: number;
  expense: number;
  balance: number;
  /** balance / income, or null when there is no income. */
  savingsRate: number | null;
}

export function summarize(txs: Transaction[], month: string): MonthSummary {
  let income = 0;
  let expense = 0;
  for (const t of txs) {
    if (monthOf(t.date) !== month) continue;
    if (t.type === 'income') income += t.amountKurus;
    else expense += t.amountKurus;
  }
  const balance = income - expense;
  return { income, expense, balance, savingsRate: income > 0 ? balance / income : null };
}

/** Percentage change vs previous value. null when previous is 0. */
export function changePct(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** Short Turkish label for a month-over-month spending change, e.g. "Geçen aya göre +%12". */
export function changeLabel(current: number, previous: number): string {
  const pct = changePct(current, previous);
  if (pct === null) return 'Geçen ay harcama yoktu';
  if (pct === 0) return 'Geçen ayla aynı';
  return `Geçen aya göre ${pct > 0 ? '+' : '-'}%${Math.abs(pct)}`;
}

export interface TrendPoint {
  month: string;
  income: number;
  expense: number;
  net: number;
}

export function trend(txs: Transaction[], endMonth: string, n: number): TrendPoint[] {
  return lastNMonths(endMonth, n).map((month) => {
    const s = summarize(txs, month);
    return { month, income: s.income, expense: s.expense, net: s.balance };
  });
}

export interface CategoryShare {
  categoryId: string;
  total: number;
  /** Share of total expense, 0-100, integer. */
  pct: number;
}

export function expenseByCategory(txs: Transaction[], month: string): CategoryShare[] {
  const sums = new Map<string, number>();
  let total = 0;
  for (const t of txs) {
    if (t.type !== 'expense' || monthOf(t.date) !== month) continue;
    sums.set(t.categoryId, (sums.get(t.categoryId) ?? 0) + t.amountKurus);
    total += t.amountKurus;
  }
  return [...sums.entries()]
    .map(([categoryId, sum]) => ({ categoryId, total: sum, pct: total > 0 ? Math.round((sum / total) * 100) : 0 }))
    .sort((a, b) => b.total - a.total);
}

export type BudgetStatus = 'ok' | 'near' | 'over';

export const budgetStatus = (spent: number, limit: number): BudgetStatus =>
  spent > limit ? 'over' : limit > 0 && spent / limit >= 0.8 ? 'near' : 'ok';

export const STATUS_LABEL: Record<BudgetStatus, string> = { ok: 'Yolunda', near: 'Sınıra yakın', over: 'Aşıldı' };

export interface BudgetOverview {
  limit: number;
  spent: number;
  remaining: number;
  /** spent / limit, 0 when there is no limit. */
  ratio: number;
  status: BudgetStatus;
}

/** Total budget: sum of category limits for the month, or the default when none are set. */
export function budgetOverview(budgets: Budget[], month: string, spent: number, defaultLimit: number): BudgetOverview {
  const monthBudgets = budgets.filter((b) => b.month === month);
  const limit = monthBudgets.length > 0 ? monthBudgets.reduce((s, b) => s + b.limitKurus, 0) : defaultLimit;
  return {
    limit,
    spent,
    remaining: limit - spent,
    ratio: limit > 0 ? spent / limit : 0,
    status: limit > 0 ? budgetStatus(spent, limit) : 'ok',
  };
}

/**
 * Daily spendable amount = remaining / days left including today.
 * Only for the current month; never negative. Returns null otherwise.
 */
export function dailyLimit(remainingKurus: number, month: string, today = todayStr()): number | null {
  if (monthOf(today) !== month) return null;
  const daysLeft = daysInMonth(month) - Number(today.slice(8, 10)) + 1;
  return Math.max(0, Math.floor(remainingKurus / daysLeft));
}

export function categoryName(categories: Category[], id: string): string {
  return categories.find((c) => c.id === id)?.name ?? 'Silinmiş kategori';
}

export function sortTransactions(txs: Transaction[], key: 'date' | 'amount', dir: 'asc' | 'desc'): Transaction[] {
  const sign = dir === 'asc' ? 1 : -1;
  return txs
    .map((t, i) => ({ t, i }))
    .sort((a, b) => {
      const primary = key === 'date' ? a.t.date.localeCompare(b.t.date) : a.t.amountKurus - b.t.amountKurus;
      // Same day / amount: most recently added first, whichever direction.
      return primary !== 0 ? primary * sign : b.i - a.i;
    })
    .map((x) => x.t);
}

/**
 * Estimated completion date for a savings goal, based on the average monthly
 * saving since it was created. null when nothing has been saved yet.
 */
export function estimateCompletion(goal: { targetKurus: number; savedKurus: number; createdAt: string }, today = todayStr()): string | null {
  if (goal.savedKurus >= goal.targetKurus) return today;
  const elapsedDays = Math.max(30, (parseDate(today).getTime() - parseDate(goal.createdAt).getTime()) / 86_400_000);
  const perDay = goal.savedKurus / elapsedDays;
  if (perDay <= 0) return null;
  return addDays(today, Math.ceil((goal.targetKurus - goal.savedKurus) / perDay));
}

export const WEEKDAY_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'] as const;

export interface WeekdaySpend {
  /** 0 = Monday ... 6 = Sunday. */
  weekday: number;
  total: number;
  count: number;
  /** Total divided by how many times that weekday occurs in the range (spend on an average such day). */
  average: number;
}

/** Expense per weekday for the months in `months`; the average counts days up to `lastDate` (inclusive). */
export function spendByWeekday(txs: Transaction[], months: string[], lastDate = todayStr()): WeekdaySpend[] {
  const inRange = new Set(months);
  const total = Array<number>(7).fill(0);
  const count = Array<number>(7).fill(0);
  for (const t of txs) {
    if (t.type !== 'expense' || !inRange.has(monthOf(t.date))) continue;
    const wd = (parseDate(t.date).getDay() + 6) % 7;
    total[wd] += t.amountKurus;
    count[wd] += 1;
  }

  const occurrences = Array<number>(7).fill(0);
  for (const m of months) {
    for (let d = 1; d <= daysInMonth(m); d++) {
      const date = `${m}-${String(d).padStart(2, '0')}`;
      if (date <= lastDate) occurrences[(parseDate(date).getDay() + 6) % 7] += 1;
    }
  }
  return total.map((sum, weekday) => ({
    weekday,
    total: sum,
    count: count[weekday],
    average: occurrences[weekday] > 0 ? Math.round(sum / occurrences[weekday]) : 0,
  }));
}

export interface MonthlyNeed {
  /** Amount to set aside each month to reach the target on its date. */
  perMonthKurus: number;
  /** Whole months left (at least 1), counted in 30.44-day months. */
  months: number;
  /** The target date has already passed, so the whole remainder is due. */
  overdue: boolean;
}

/** What a goal needs per month to finish by its target date. null once the goal is reached. */
export function monthlyNeed(goal: { targetKurus: number; savedKurus: number; targetDate: string }, today = todayStr()): MonthlyNeed | null {
  const remaining = goal.targetKurus - goal.savedKurus;
  if (remaining <= 0) return null;
  const daysLeft = (parseDate(goal.targetDate).getTime() - parseDate(today).getTime()) / 86_400_000;
  if (daysLeft <= 0) return { perMonthKurus: remaining, months: 1, overdue: true };
  const months = Math.max(1, Math.ceil(daysLeft / 30.44));
  return { perMonthKurus: Math.ceil(remaining / months), months, overdue: false };
}

/** Total monthly saving needed to finish every open goal on time; overdue goals are counted separately. */
export function totalMonthlyNeed(goals: { targetKurus: number; savedKurus: number; targetDate: string }[], today = todayStr()): { perMonthKurus: number; overdueCount: number } {
  let perMonthKurus = 0;
  let overdueCount = 0;
  for (const g of goals) {
    const need = monthlyNeed(g, today);
    if (!need) continue;
    if (need.overdue) overdueCount++;
    else perMonthKurus += need.perMonthKurus;
  }
  return { perMonthKurus, overdueCount };
}

/** Overall progress across savings goals: completed count and whole-percent of the combined target saved. */
export function goalsProgress(goals: { targetKurus: number; savedKurus: number }[]): { done: number; percent: number } {
  const target = goals.reduce((s, g) => s + g.targetKurus, 0);
  // Cap each goal at its target so one overfunded goal cannot hide the others.
  const saved = goals.reduce((s, g) => s + Math.min(g.savedKurus, g.targetKurus), 0);
  return {
    done: goals.filter((g) => g.targetKurus > 0 && g.savedKurus >= g.targetKurus).length,
    percent: target > 0 ? Math.round((saved / target) * 100) : 0
  };
}

/** Share of income kept over a set of months, in whole percent. null when there was no income. */
export function savingsRate(points: Pick<TrendPoint, 'income' | 'expense'>[]): number | null {
  const income = points.reduce((s, p) => s + p.income, 0);
  if (income <= 0) return null;
  const expense = points.reduce((s, p) => s + p.expense, 0);
  return Math.round(((income - expense) / income) * 100);
}

/** The `limit` largest expenses in the given months; ties go to the more recent one. */
export function topExpenses(txs: Transaction[], months: string[], limit = 5): Transaction[] {
  const inPeriod = new Set(months);
  return txs
    .filter((t) => t.type === 'expense' && inPeriod.has(monthOf(t.date)))
    .sort((a, b) => b.amountKurus - a.amountKurus || b.date.localeCompare(a.date))
    .slice(0, limit);
}

/** Categories whose spending went past their limit. Categories without a limit are ignored. */
export function overLimitCategories(spentBy: Map<string, number>, limits: Map<string, number>): string[] {
  const out: string[] = [];
  for (const [id, limit] of limits) if (limit > 0 && (spentBy.get(id) ?? 0) > limit) out.push(id);
  return out;
}

/** For each month, how many expense categories spent past their limit that month. */
export function overLimitHistory(txs: Transaction[], budgets: Budget[], months: string[]): { month: string; count: number }[] {
  return months.map((month) => {
    const spentBy = new Map<string, number>();
    for (const t of txs) if (t.type === 'expense' && monthOf(t.date) === month) spentBy.set(t.categoryId, (spentBy.get(t.categoryId) ?? 0) + t.amountKurus);
    const limits = new Map(budgets.filter((b) => b.month === month).map((b) => [b.categoryId, b.limitKurus]));
    return { month, count: overLimitCategories(spentBy, limits).length };
  });
}

/** Whole days from `today` to `target` (both YYYY-MM-DD); negative once the date has passed. */
export function daysUntil(target: string, today: string): number {
  const ms = (d: string) => {
    const [y, m, day] = d.split('-').map(Number);
    return Date.UTC(y, m - 1, day);
  };
  return Math.round((ms(target) - ms(today)) / 86_400_000);
}

/** Average per month over a period of `months` months, rounded to whole kuruş. */
export function monthlyAverage(totalKurus: number, months: number): number {
  return months > 0 ? Math.round(totalKurus / months) : 0;
}

/** The unfinished goal whose target date comes first (ties keep list order). null when none is open. */
export function nextGoalDeadline<G extends { targetKurus: number; savedKurus: number; targetDate: string }>(goals: G[]): G | null {
  let next: G | null = null;
  for (const g of goals) {
    if (g.targetKurus <= 0 || g.savedKurus >= g.targetKurus) continue;
    if (next === null || g.targetDate < next.targetDate) next = g;
  }
  return next;
}

/** Goals ordered for display: open goals by target date (ties keep list order), finished goals last. */
export function sortGoals<G extends { targetKurus: number; savedKurus: number; targetDate: string }>(goals: G[]): G[] {
  const isDone = (g: G) => g.targetKurus > 0 && g.savedKurus >= g.targetKurus;
  return goals
    .map((g, i) => ({ g, i }))
    .sort((a, b) => Number(isDone(a.g)) - Number(isDone(b.g)) || (isDone(a.g) ? 0 : a.g.targetDate.localeCompare(b.g.targetDate)) || a.i - b.i)
    .map((x) => x.g);
}

/** The month with the highest expense (earliest wins ties). null when nothing was spent. */
export function peakExpenseMonth<P extends { expense: number }>(points: P[]): P | null {
  let peak: P | null = null;
  for (const p of points) {
    if (p.expense > 0 && (peak === null || p.expense > peak.expense)) peak = p;
  }
  return peak;
}

/** Share of the limit already spent, in whole percent. null when there is no limit. */
export function usedPercent(spent: number, limit: number): number | null {
  return limit > 0 ? Math.round((spent / limit) * 100) : null;
}

/** The month with the highest net savings (earliest wins ties). null when no month saved anything. */
export function bestSavingsMonth<P extends { net: number }>(points: P[]): P | null {
  let best: P | null = null;
  for (const p of points) {
    if (p.net > 0 && (best === null || p.net > best.net)) best = p;
  }
  return best;
}

/** Average net savings per month over the given points (rounded to whole kuruş). null when empty. */
export function averageNet<P extends { net: number }>(points: P[]): number | null {
  if (points.length === 0) return null;
  return Math.round(points.reduce((sum, p) => sum + p.net, 0) / points.length);
}

/** How many of the given months ended with positive net savings. */
export function savingMonthsCount<P extends { net: number }>(points: P[]): number {
  return points.filter((p) => p.net > 0).length;
}

/** Days between `start` and `end` (inclusive) on which no expense was recorded, plus the longest run of them. */
export function noSpendDays(txs: Transaction[], start: string, end: string): { free: number; total: number; streak: number } {
  const spent = new Set(txs.filter((t) => t.type === 'expense').map((t) => t.date));
  let free = 0;
  let total = 0;
  let run = 0;
  let streak = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) {
    total++;
    if (spent.has(d)) {
      run = 0;
    } else {
      free++;
      streak = Math.max(streak, ++run);
    }
  }
  return { free, total, streak };
}

/** The day with the highest total expenses between `start` and `end` (earliest wins ties). null when nothing was spent. */
export function peakSpendDay(txs: Transaction[], start: string, end: string): { date: string; kurus: number } | null {
  const byDay = new Map<string, number>();
  for (const t of txs) {
    if (t.type === 'expense' && t.date >= start && t.date <= end) byDay.set(t.date, (byDay.get(t.date) ?? 0) + t.amountKurus);
  }
  let peak: { date: string; kurus: number } | null = null;
  for (const [date, kurus] of byDay) {
    if (peak === null || kurus > peak.kurus || (kurus === peak.kurus && date < peak.date)) peak = { date, kurus };
  }
  return peak;
}

/** Average amount of one expense between `start` and `end` (rounded to kuruş) with how many there were. null when there are none. */
export function averageExpense(txs: Transaction[], start: string, end: string): { kurus: number; count: number } | null {
  let sum = 0;
  let count = 0;
  for (const t of txs) {
    if (t.type === 'expense' && t.date >= start && t.date <= end) { sum += t.amountKurus; count += 1; }
  }
  return count === 0 ? null : { kurus: Math.round(sum / count), count };
}

/** The category with the most expenses between `start` and `end` (higher total wins ties, then id). null when nothing was spent. */
export function busiestCategory(txs: Transaction[], start: string, end: string): { categoryId: string; count: number } | null {
  const by = new Map<string, { count: number; kurus: number }>();
  for (const t of txs) {
    if (t.type !== 'expense' || t.date < start || t.date > end) continue;
    const cur = by.get(t.categoryId) ?? { count: 0, kurus: 0 };
    by.set(t.categoryId, { count: cur.count + 1, kurus: cur.kurus + t.amountKurus });
  }
  let best: { categoryId: string; count: number; kurus: number } | null = null;
  for (const [categoryId, v] of by) {
    if (best === null || v.count > best.count || (v.count === best.count && (v.kurus > best.kurus || (v.kurus === best.kurus && categoryId < best.categoryId)))) best = { categoryId, ...v };
  }
  return best && { categoryId: best.categoryId, count: best.count };
}

/** The largest single income between `start` and `end` (earliest wins ties). null when there was no income. */
export function biggestIncome(txs: Transaction[], start: string, end: string): { date: string; kurus: number } | null {
  let best: { date: string; kurus: number } | null = null;
  for (const t of txs) {
    if (t.type !== 'income' || t.date < start || t.date > end) continue;
    if (best === null || t.amountKurus > best.kurus || (t.amountKurus === best.kurus && t.date < best.date)) best = { date: t.date, kurus: t.amountKurus };
  }
  return best;
}

/** Average amount of one income between `start` and `end` (rounded to kuruş) with how many there were. null when there is none. */
export function averageIncome(txs: Transaction[], start: string, end: string): { kurus: number; count: number } | null {
  let sum = 0;
  let count = 0;
  for (const t of txs) {
    if (t.type === 'income' && t.date >= start && t.date <= end) { sum += t.amountKurus; count += 1; }
  }
  return count === 0 ? null : { kurus: Math.round(sum / count), count };
}

/** How many different days between `start` and `end` had at least one income. */
export function incomeDays(txs: Transaction[], start: string, end: string): number {
  const days = new Set<string>();
  for (const t of txs) {
    if (t.type === 'income' && t.date >= start && t.date <= end) days.add(t.date);
  }
  return days.size;
}

/** The smallest single expense between `start` and `end` (earliest wins ties). null when nothing was spent. */
export function smallestExpense(txs: Transaction[], start: string, end: string): { date: string; kurus: number } | null {
  let best: { date: string; kurus: number } | null = null;
  for (const t of txs) {
    if (t.type !== 'expense' || t.date < start || t.date > end) continue;
    if (best === null || t.amountKurus < best.kurus || (t.amountKurus === best.kurus && t.date < best.date)) best = { date: t.date, kurus: t.amountKurus };
  }
  return best;
}
