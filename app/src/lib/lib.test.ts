import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatKurus, parseToKurus } from './money.ts';
import { relativeDay, shiftMonth, daysInMonth, lastNMonths } from './date.ts';
import { budgetOverview, budgetStatus, changePct, dailyLimit, expenseByCategory, monthlyNeed, savingsRate, spendByWeekday, summarize, topExpenses } from './calc.ts';
import type { Transaction } from '../data/types.ts';

const tx = (over: Partial<Transaction>): Transaction => ({
  id: 'x', type: 'expense', amountKurus: 100, accountId: 'acc-main', categoryId: 'a', date: '2026-12-01', paymentMethod: 'card', note: '', recurring: false, ...over,
});

test('formats and parses money in kuruş', () => {
  assert.equal(formatKurus(1967000).replace(/\s/g, ''), '₺19.670,00');
  assert.equal(parseToKurus('1.250,50'), 125050);
  assert.equal(parseToKurus('1250,5'), 125050);
  assert.equal(parseToKurus('1250.50'), 125050);
  assert.equal(parseToKurus('1.250'), 125000);
  assert.ok(Number.isNaN(parseToKurus('abc')));
  assert.ok(Number.isNaN(parseToKurus('')));
});

test('date helpers', () => {
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(daysInMonth('2026-02'), 28);
  assert.deepEqual(lastNMonths('2026-12', 3), ['2026-10', '2026-11', '2026-12']);
  assert.equal(relativeDay('2026-12-05', '2026-12-05'), 'Bugün');
  assert.equal(relativeDay('2026-12-04', '2026-12-05'), 'Dün');
  assert.equal(relativeDay('2026-12-31', '2027-01-01'), 'Dün');
  assert.equal(relativeDay('2026-12-05', '2026-12-06'), 'Dün');
});

test('summary, savings rate and change', () => {
  const txs = [tx({ type: 'income', amountKurus: 1000 }), tx({ amountKurus: 250 }), tx({ amountKurus: 99, date: '2026-11-01' })];
  const s = summarize(txs, '2026-12');
  assert.deepEqual([s.income, s.expense, s.balance, s.savingsRate], [1000, 250, 750, 0.75]);
  assert.equal(summarize(txs, '2026-10').savingsRate, null);
  assert.equal(changePct(120, 100), 20);
  assert.equal(changePct(50, 100), -50);
  assert.equal(changePct(5, 0), null);
});

test('category shares use the share of total expense', () => {
  const shares = expenseByCategory([tx({ categoryId: 'a', amountKurus: 750 }), tx({ categoryId: 'b', amountKurus: 250 })], '2026-12');
  assert.deepEqual(shares.map((s) => [s.categoryId, s.pct]), [['a', 75], ['b', 25]]);
});

test('budget overview and status', () => {
  assert.equal(budgetStatus(79, 100), 'ok');
  assert.equal(budgetStatus(80, 100), 'near');
  assert.equal(budgetStatus(101, 100), 'over');
  const budgets = [{ month: '2026-12', categoryId: 'a', limitKurus: 600 }, { month: '2026-12', categoryId: 'b', limitKurus: 400 }];
  assert.equal(budgetOverview(budgets, '2026-12', 500, 9999).limit, 1000);
  assert.equal(budgetOverview(budgets, '2026-11', 500, 9999).limit, 9999);
});

test('daily limit: current month only, never negative', () => {
  // 31-day month, today is the 5th -> 27 days left including today
  assert.equal(dailyLimit(2700, '2026-12', '2026-12-05'), 100);
  assert.equal(dailyLimit(-500, '2026-12', '2026-12-05'), 0);
  assert.equal(dailyLimit(2700, '2026-11', '2026-12-05'), null);
});

import { estimateCompletion, sortTransactions } from './calc.ts';

test('sorting keeps the latest added first on ties', () => {
  const a = tx({ id: 'a', date: '2026-12-01', amountKurus: 5 });
  const b = tx({ id: 'b', date: '2026-12-01', amountKurus: 9 });
  const c = tx({ id: 'c', date: '2026-12-02', amountKurus: 1 });
  assert.deepEqual(sortTransactions([a, b, c], 'date', 'desc').map((t) => t.id), ['c', 'b', 'a']);
  assert.deepEqual(sortTransactions([a, b, c], 'amount', 'asc').map((t) => t.id), ['c', 'a', 'b']);
});

test('goal completion estimate', () => {
  const goal = { targetKurus: 1000, savedKurus: 500, createdAt: '2026-06-05' };
  // 183 days -> ~2.73/day, 500 left -> ~183 days
  const est = estimateCompletion(goal, '2026-12-05');
  assert.ok(est && est > '2027-05-01' && est < '2027-07-01', String(est));
  assert.equal(estimateCompletion({ ...goal, savedKurus: 0 }, '2026-12-05'), null);
  assert.equal(estimateCompletion({ ...goal, savedKurus: 1000 }, '2026-12-05'), '2026-12-05');
});

test('spend by weekday groups expenses and averages over occurrences', () => {
  // 2026-12-07 is a Monday, 2026-12-13 a Sunday.
  const txs = [
    tx({ date: '2026-12-07', amountKurus: 1000 }),
    tx({ date: '2026-12-14', amountKurus: 500 }),
    tx({ date: '2026-12-13', amountKurus: 300 }),
    tx({ date: '2026-12-13', amountKurus: 900, type: 'income' }),
  ];
  const rows = spendByWeekday(txs, ['2026-12'], '2026-12-31');
  assert.equal(rows.length, 7);
  assert.equal(rows[0].total, 1500);
  assert.equal(rows[0].count, 2);
  assert.equal(rows[6].total, 300, 'income is ignored');
  // December 2026 has 4 Mondays (7, 14, 21, 28).
  assert.equal(rows[0].average, 375);
  // Only days up to the 10th count: Mondays = 1 (the 7th).
  assert.equal(spendByWeekday(txs, ['2026-12'], '2026-12-10')[0].average, 1500);
});

test('monthly need spreads the remainder over the months left', () => {
  const goal = { targetKurus: 120_000, savedKurus: 0, targetDate: '2027-06-05' };
  // 182 days from 2026-12-05 -> 6 months -> 20_000 each.
  assert.deepEqual(monthlyNeed(goal, '2026-12-05'), { perMonthKurus: 20_000, months: 6, overdue: false });
  assert.equal(monthlyNeed({ ...goal, savedKurus: 120_000 }, '2026-12-05'), null);
  // Less than a month left still counts as one month.
  assert.equal(monthlyNeed({ ...goal, targetDate: '2026-12-10' }, '2026-12-05')?.months, 1);
  // Past the date: everything that is left is due now.
  assert.deepEqual(monthlyNeed({ ...goal, savedKurus: 20_000, targetDate: '2026-11-01' }, '2026-12-05'), { perMonthKurus: 100_000, months: 1, overdue: true });
});

test('savingsRate is the share of income kept, null without income', () => {
  assert.equal(savingsRate([{ income: 100_000, expense: 70_000 }, { income: 100_000, expense: 90_000 }]), 20);
  assert.equal(savingsRate([{ income: 100_000, expense: 120_000 }]), -20);
  assert.equal(savingsRate([{ income: 0, expense: 5_000 }]), null);
});

test('topExpenses ranks the largest expenses of the period, ignoring income and other months', () => {
  const txs = [
    tx({ id: 'a', amountKurus: 500, date: '2026-12-02' }),
    tx({ id: 'b', amountKurus: 900, date: '2026-11-20' }),
    tx({ id: 'c', amountKurus: 900, date: '2026-12-05' }),
    tx({ id: 'd', type: 'income', amountKurus: 9_999, date: '2026-12-01' }),
    tx({ id: 'e', amountKurus: 7_000, date: '2026-05-01' }),
  ];
  assert.deepEqual(topExpenses(txs, ['2026-11', '2026-12'], 2).map((t) => t.id), ['c', 'b']);
  assert.equal(topExpenses(txs, ['2026-11', '2026-12']).length, 3);
});
