import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accountBalance, netWorthHistory, netWorthKurus, toKurus } from '../data/accounts.ts';
import { DEFAULT_CATEGORIES } from '../data/categories.ts';
import type { Account, Transaction, Transfer } from '../data/types.ts';
import { createCategorizer, frequentTransactions, normalize } from './categorize.ts';
import { averageExpense, averageIncome, averageNet, incomeDays, smallestExpense, bestSavingsMonth, biggestIncome, busiestCategory, changeLabel, daysUntil, monthlyAverage, noSpendDays, peakSpendDay, goalsProgress, nextGoalDeadline, overLimitCategories, overLimitHistory, peakExpenseMonth, savingMonthsCount, sortGoals, totalMonthlyNeed, usedPercent } from './calc.ts';
import { buildInsights, projectMonthEnd, spentThroughDay } from './insights.ts';
import { parseCsv, parseLooseAmount, parseLooseDate, parseStatement } from './statement.ts';

const tl = (n: number) => Math.round(n * 100);
let n = 0;
const tx = (date: string, amount: number, categoryId = 'market', over: Partial<Transaction> = {}): Transaction => ({
  id: `t${++n}`, type: 'expense', amountKurus: tl(amount), accountId: 'a', categoryId, date, paymentMethod: 'card', note: '', recurring: false, ...over,
});
const settings = { theme: 'light' as const, defaultBudgetKurus: 0, rates: { USD: 40, EUR: 50 } };
const data = (txs: Transaction[], budgets: { month: string; categoryId: string; limitKurus: number }[] = [], def = 0) => ({
  transactions: txs, categories: DEFAULT_CATEGORIES, budgets, settings: { ...settings, defaultBudgetKurus: def },
});

test('normalize folds Turkish letters and punctuation', () => {
  assert.equal(normalize('MİGROS Jet #12 – Kadıköy'), 'migros jet 12 kadikoy');
});

// ---- insights -------------------------------------------------------------------------------

test('projection adds what earlier months still spent after the same day', () => {
  // Rent 1000 on the 1st in each month, 600 more later in the month.
  const hist = ['2026-09', '2026-10', '2026-11'].flatMap((m) => [tx(`${m}-01`, 1000, 'kira'), tx(`${m}-20`, 600)]);
  const now = [tx('2026-12-01', 1000, 'kira')];
  assert.equal(projectMonthEnd([...hist, ...now], '2026-12', '2026-12-05'), tl(1600));
  assert.equal(projectMonthEnd(now, '2026-11', '2026-12-05'), null, 'not the current month');
});

test('projection falls back to a straight line without history, and waits a few days', () => {
  const now = [tx('2026-12-01', 100), tx('2026-12-09', 100)];
  assert.equal(projectMonthEnd(now, '2026-12', '2026-12-10'), tl(200 / 10 * 31));
  assert.equal(projectMonthEnd(now, '2026-12', '2026-12-03'), null);
});

test('spentThroughDay respects day and category', () => {
  const t = [tx('2026-12-01', 10), tx('2026-12-05', 20, 'kira'), tx('2026-12-06', 40)];
  assert.equal(spentThroughDay(t, '2026-12', 5), tl(30));
  assert.equal(spentThroughDay(t, '2026-12', 31, 'market'), tl(50));
});

test('warns when the month is on pace to exceed the budget', () => {
  const hist = ['2026-09', '2026-10', '2026-11'].flatMap((m) => [tx(`${m}-02`, 500), tx(`${m}-25`, 500)]);
  const now = [tx('2026-12-02', 900)];
  const out = buildInsights(data([...hist, ...now], [], tl(1200)), '2026-12', '2026-12-10');
  const i = out.find((x) => x.id === 'budget-proj');
  assert.ok(i);
  assert.equal(i.tone, 'bad');
});

test('says the budget is on track when the projection is comfortably below it', () => {
  const hist = ['2026-09', '2026-10', '2026-11'].flatMap((m) => [tx(`${m}-02`, 100), tx(`${m}-25`, 100)]);
  const out = buildInsights(data([...hist, tx('2026-12-02', 100)], [], tl(1000)), '2026-12', '2026-12-10');
  assert.equal(out.find((x) => x.id === 'budget-proj')?.tone, 'good');
});

test('flags a category far above its usual level on the same day', () => {
  const hist = ['2026-09', '2026-10', '2026-11'].flatMap((m) => [tx(`${m}-03`, 100, 'eglence')]);
  const out = buildInsights(data([...hist, tx('2026-12-03', 600, 'eglence')]), '2026-12', '2026-12-10');
  assert.ok(out.some((x) => x.id === 'anomaly-eglence'));
});

test('does not flag a category with too little history', () => {
  const out = buildInsights(data([tx('2026-11-03', 100, 'eglence'), tx('2026-12-03', 900, 'eglence')]), '2026-12', '2026-12-10');
  assert.ok(!out.some((x) => x.id.startsWith('anomaly')));
});

test('reports exceeded category budgets and nothing for an empty month', () => {
  const b = [{ month: '2026-12', categoryId: 'market', limitKurus: tl(500) }];
  const out = buildInsights(data([tx('2026-12-02', 800)], b), '2026-12', '2026-12-10');
  assert.equal(out.find((x) => x.id === 'cat-over-market')?.tone, 'bad');
  assert.deepEqual(buildInsights(data([]), '2026-12', '2026-12-10'), []);
});

// ---- categorising ---------------------------------------------------------------------------

test('learns from the user history before falling back to keywords', () => {
  const history = [tx('2026-11-01', 50, 'eglence', { note: 'Migros Jet' }), tx('2026-11-02', 60, 'eglence', { note: 'MIGROS JET' })];
  const guess = createCategorizer(history, DEFAULT_CATEGORIES);
  assert.equal(guess('migros jet', 'expense'), 'eglence');
  assert.equal(guess('Migros Kadıköy', 'expense'), 'eglence', 'shared token with a clear majority');
  const fresh = createCategorizer([], DEFAULT_CATEGORIES);
  assert.equal(fresh('MIGROS 1234 ISTANBUL', 'expense'), 'market');
  assert.equal(fresh('Netflix.com', 'expense'), 'eglence');
  assert.equal(fresh('Aralık maaşı', 'income'), 'maas');
  assert.equal(fresh('xyz bilinmeyen', 'expense'), null);
  assert.equal(fresh('Migros', 'income'), null, 'respects the transaction type');
});

test('frequent transactions need at least two repeats and use the latest amount', () => {
  const t = [
    tx('2026-11-01', 100, 'ulasim', { note: 'Metro' }), tx('2026-11-20', 120, 'ulasim', { note: 'metro' }),
    tx('2026-11-21', 50, 'market', { note: 'Tek seferlik' }),
  ];
  const f = frequentTransactions(t, 5, '2026-12-05');
  assert.equal(f.length, 1);
  assert.equal(f[0].amountKurus, tl(120));
  assert.equal(f[0].count, 2);
});

// ---- statement import -----------------------------------------------------------------------

test('parses dates and amounts the way Turkish banks write them', () => {
  assert.equal(parseLooseDate('05.12.2026 14:03'), '2026-12-05');
  assert.equal(parseLooseDate('5/12/2026'), '2026-12-05');
  assert.equal(parseLooseDate('2026-12-05'), '2026-12-05');
  assert.equal(parseLooseDate('31.02.2026'), null);
  assert.equal(parseLooseDate('Tarih'), null);
  assert.equal(parseLooseAmount('-1.234,56 TL'), -123456);
  assert.equal(parseLooseAmount('1,234.56'), 123456);
  assert.equal(parseLooseAmount('(250,00)'), -25000);
  assert.equal(parseLooseAmount('250,00-'), -25000);
  assert.equal(parseLooseAmount('+500'), 50000);
  assert.equal(parseLooseAmount('1.250'), 125000);
  assert.equal(parseLooseAmount('abc'), NaN);
  assert.equal(parseLooseAmount(''), NaN);
});

test('parseCsv handles quotes, delimiters and line endings', () => {
  assert.deepEqual(parseCsv('a;b\r\n"x;y";"he said ""hi"""\n'), [['a', 'b'], ['x;y', 'he said "hi"']]);
  assert.deepEqual(parseCsv('a,b\n1,2'), [['a', 'b'], ['1', '2']]);
  assert.deepEqual(parseCsv('a\tb\n1\t2'), [['a', 'b'], ['1', '2']]);
});

test('reads a statement with a preamble and a signed amount column', () => {
  const csv = [
    'Hesap Hareketleri;;;', 'Müşteri No;12345;;', 'Tarih;Açıklama;Tutar;Bakiye',
    '01.12.2026;MAAŞ ÖDEMESİ;32.000,00;40.000,00', '02.12.2026;MIGROS KADIKÖY;-1.850,50;38.149,50', ';;;', 'Toplam;;30.149,50;',
  ].join('\n');
  const r = parseStatement(csv);
  assert.equal(r.error, undefined);
  assert.deepEqual(r.rows, [
    { date: '2026-12-01', type: 'income', amountKurus: tl(32000), note: 'MAAŞ ÖDEMESİ' },
    { date: '2026-12-02', type: 'expense', amountKurus: 185050, note: 'MIGROS KADIKÖY' },
  ]);
});

test('reads a statement with separate debit and credit columns', () => {
  const r = parseStatement('Tarih,Açıklama,Borç,Alacak\n2026-12-01,Kira,"12.000,00",\n2026-12-03,Burs,,"3.000,00"');
  assert.equal(r.rows.length, 2);
  assert.equal(r.rows[0].type, 'expense');
  assert.equal(r.rows[1].type, 'income');
  assert.equal(r.rows[1].amountKurus, tl(3000));
});

test('explains why an unrecognised file cannot be imported', () => {
  assert.match(parseStatement('foo,bar\n1,2').error ?? '', /Sütunlar tanınamadı/);
  assert.match(parseStatement('Tarih;Açıklama;Tutar\n').error ?? '', /bulunamadı/);
});

// ---- accounts -------------------------------------------------------------------------------

test('account balance and net worth across currencies and transfers', () => {
  const accounts: Account[] = [
    { id: 'a', name: 'Banka', type: 'bank', currency: 'TRY', openingMinor: tl(1000) },
    { id: 'u', name: 'Dolar', type: 'savings', currency: 'USD', openingMinor: 10000 },
  ];
  const txs = [
    tx('2026-12-01', 200, 'market', { accountId: 'a' }),
    tx('2026-12-02', 500, 'maas', { accountId: 'a', type: 'income' }),
    { ...tx('2026-12-03', 400, 'market', { accountId: 'u' }), foreignMinor: 1000 },
  ];
  const transfers: Transfer[] = [{ id: 'x', date: '2026-12-04', fromId: 'a', toId: 'u', fromMinor: tl(400), toMinor: 1000, note: '' }];
  assert.equal(accountBalance(accounts[0], txs, transfers), tl(1000 - 200 + 500 - 400));
  assert.equal(accountBalance(accounts[1], txs, transfers), 10000 - 1000 + 1000);
  assert.equal(toKurus(1000, 'USD', settings.rates), tl(400));
  assert.equal(netWorthKurus({ accounts, transactions: txs, transfers, settings }), tl(900) + 10000 * 40);
});

test('a bill paid earlier than usual this month is not counted twice', () => {
  const hist = ['2026-09', '2026-10', '2026-11'].map((m) => tx(`${m}-08`, 1000, 'faturalar'));
  const proj = projectMonthEnd([...hist, tx('2026-12-02', 1000, 'faturalar')], '2026-12', '2026-12-05', 'faturalar');
  assert.ok(proj !== null && proj <= tl(1150), `projection ${proj}`);
});

test('regular large payments such as rent are not called unusual', () => {
  const hist = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'].flatMap((m) => [
    tx(`${m}-01`, 12000, 'kira'), tx(`${m}-05`, 100), tx(`${m}-09`, 120), tx(`${m}-12`, 90),
  ]);
  const out = buildInsights(data([...hist, tx('2026-12-01', 12000, 'kira')]), '2026-12', '2026-12-10');
  assert.ok(!out.some((x) => x.id === 'big-expense'));
  const odd = buildInsights(data([...hist, tx('2026-12-03', 9000, 'giyim')]), '2026-12', '2026-12-10');
  assert.ok(odd.some((x) => x.id === 'big-expense'));
});

test('net worth history only counts what happened up to each month end', () => {
  const acc: Account = { id: 'a', name: 'Ana', type: 'bank', currency: 'TRY', openingMinor: tl(1000) };
  const txs = [tx('2026-10-15', 200, 'market', { type: 'income' }), tx('2026-11-03', 300)];
  const history = netWorthHistory({ accounts: [acc], transactions: txs, transfers: [], settings }, ['2026-09', '2026-10', '2026-11']);
  assert.deepEqual(history.map((h) => h.kurus), [tl(1000), tl(1200), tl(900)]);
});

test('only categories past their limit are reported as over budget', () => {
  const spent = new Map([['market', 500], ['kira', 300], ['giyim', 50]]);
  const limits = new Map([['market', 400], ['kira', 300], ['giyim', 0], ['yakit', 100]]);
  assert.deepEqual(overLimitCategories(spent, limits), ['market']);
});

test('over-limit history counts exceeded categories per month', () => {
  const txs = [tx('2026-10-05', 500), tx('2026-10-06', 50, 'kira'), tx('2026-11-05', 100)];
  const budgets = [
    { month: '2026-10', categoryId: 'market', limitKurus: tl(400) },
    { month: '2026-10', categoryId: 'kira', limitKurus: tl(100) },
    { month: '2026-11', categoryId: 'market', limitKurus: tl(400) },
  ];
  assert.deepEqual(overLimitHistory(txs, budgets, ['2026-10', '2026-11', '2026-12']), [
    { month: '2026-10', count: 1 }, { month: '2026-11', count: 0 }, { month: '2026-12', count: 0 },
  ]);
});

test('goals progress caps overfunded goals and counts completed ones', () => {
  const goals = [{ targetKurus: 1000, savedKurus: 1500 }, { targetKurus: 1000, savedKurus: 500 }];
  assert.deepEqual(goalsProgress(goals), { done: 1, percent: 75 });
  assert.deepEqual(goalsProgress([]), { done: 0, percent: 0 });
});

test('daysUntil counts whole days across month ends and goes negative when past', () => {
  assert.equal(daysUntil('2026-12-31', '2026-12-12'), 19);
  assert.equal(daysUntil('2027-01-01', '2026-12-31'), 1);
  assert.equal(daysUntil('2026-12-12', '2026-12-12'), 0);
  assert.equal(daysUntil('2026-12-10', '2026-12-12'), -2);
});

test('changeLabel describes month-over-month spending in Turkish', () => {
  assert.equal(changeLabel(112, 100), 'Geçen aya göre +%12');
  assert.equal(changeLabel(80, 100), 'Geçen aya göre -%20');
  assert.equal(changeLabel(100, 100), 'Geçen ayla aynı');
  assert.equal(changeLabel(50, 0), 'Geçen ay harcama yoktu');
});

test('totalMonthlyNeed sums open goals and counts overdue ones separately', () => {
  const goals = [
    { targetKurus: 120_000, savedKurus: 0, targetDate: '2027-06-05' },
    { targetKurus: 50_000, savedKurus: 10_000, targetDate: '2026-12-01' },
    { targetKurus: 10_000, savedKurus: 10_000, targetDate: '2027-01-01' },
  ];
  assert.deepEqual(totalMonthlyNeed(goals, '2026-12-05'), { perMonthKurus: 20_000, overdueCount: 1 });
  assert.deepEqual(totalMonthlyNeed([], '2026-12-05'), { perMonthKurus: 0, overdueCount: 0 });
});

test('monthlyAverage divides a period total by its month count', () => {
  assert.equal(monthlyAverage(tl(300), 3), tl(100));
  assert.equal(monthlyAverage(100, 3), 33);
  assert.equal(monthlyAverage(500, 0), 0);
});

test('nextGoalDeadline picks the earliest open goal and skips finished ones', () => {
  const goals = [
    { name: 'a', targetKurus: 1000, savedKurus: 1000, targetDate: '2026-01-01' },
    { name: 'b', targetKurus: 1000, savedKurus: 100, targetDate: '2027-03-01' },
    { name: 'c', targetKurus: 1000, savedKurus: 0, targetDate: '2026-12-31' },
  ];
  assert.equal(nextGoalDeadline(goals)?.name, 'c');
  assert.equal(nextGoalDeadline([goals[0]]), null);
  assert.equal(nextGoalDeadline([]), null);
});

test('sortGoals puts open goals by target date first and finished goals last', () => {
  const goals = [
    { name: 'a', targetKurus: 1000, savedKurus: 1000, targetDate: '2026-01-01' },
    { name: 'b', targetKurus: 1000, savedKurus: 100, targetDate: '2027-03-01' },
    { name: 'c', targetKurus: 1000, savedKurus: 0, targetDate: '2026-12-31' },
    { name: 'd', targetKurus: 1000, savedKurus: 0, targetDate: '2026-12-31' },
  ];
  assert.deepEqual(sortGoals(goals).map((g) => g.name), ['c', 'd', 'b', 'a']);
  assert.deepEqual(sortGoals([]), []);
});

test('peakExpenseMonth finds the month with the highest expense', () => {
  const pts = [{ month: '2026-10', expense: 500 }, { month: '2026-11', expense: 900 }, { month: '2026-12', expense: 900 }];
  assert.equal(peakExpenseMonth(pts)?.month, '2026-11');
  assert.equal(peakExpenseMonth([{ month: '2026-10', expense: 0 }]), null);
  assert.equal(peakExpenseMonth([]), null);
});

test('usedPercent rounds the share of the limit and ignores missing limits', () => {
  assert.equal(usedPercent(tl(50), tl(200)), 25);
  assert.equal(usedPercent(tl(250), tl(200)), 125);
  assert.equal(usedPercent(0, tl(200)), 0);
  assert.equal(usedPercent(tl(10), 0), null);
});

test('bestSavingsMonth finds the month with the highest positive net', () => {
  const pts = [{ month: '2026-09', net: tl(100) }, { month: '2026-10', net: tl(500) }, { month: '2026-11', net: tl(500) }, { month: '2026-12', net: -tl(50) }];
  assert.equal(bestSavingsMonth(pts)?.month, '2026-10');
  assert.equal(bestSavingsMonth([{ month: '2026-10', net: 0 }, { month: '2026-11', net: -tl(5) }]), null);
  assert.equal(bestSavingsMonth([]), null);
});

test('averageNet averages net savings and allows negatives', () => {
  assert.equal(averageNet([{ net: tl(100) }, { net: tl(300) }]), tl(200));
  assert.equal(averageNet([{ net: tl(100) }, { net: -tl(300) }]), -tl(100));
  assert.equal(averageNet([]), null);
});

test('savingMonthsCount counts only months with positive net', () => {
  assert.equal(savingMonthsCount([{ net: tl(100) }, { net: -tl(50) }, { net: 0 }, { net: tl(1) }]), 2);
  assert.equal(savingMonthsCount([]), 0);
});

test('noSpendDays counts days without expenses, ignoring income', () => {
  const txs = [tx('2026-10-02', 10), tx('2026-10-02', 20), tx('2026-10-04', 5), tx('2026-10-03', 900, 'maas', { type: 'income' })];
  assert.deepEqual(noSpendDays(txs, '2026-10-01', '2026-10-05'), { free: 3, total: 5, streak: 1 });
  assert.deepEqual(noSpendDays([], '2026-10-01', '2026-10-01'), { free: 1, total: 1, streak: 1 });
  assert.equal(noSpendDays([tx('2026-10-03', 10)], '2026-10-01', '2026-10-07').streak, 4);
});

test('peakSpendDay finds the costliest day, ignoring income and other periods', () => {
  const txs = [tx('2026-10-02', 10), tx('2026-10-02', 20), tx('2026-10-04', 30), tx('2026-10-03', 900, 'maas', { type: 'income' }), tx('2026-11-01', 500)];
  assert.deepEqual(peakSpendDay(txs, '2026-10-01', '2026-10-31'), { date: '2026-10-02', kurus: tl(30) });
  assert.equal(peakSpendDay(txs, '2026-09-01', '2026-09-30'), null);
});

test('averageExpense averages single expenses, ignoring income and other periods', () => {
  const txs = [tx('2026-10-02', 10), tx('2026-10-04', 25), tx('2026-10-03', 900, 'maas', { type: 'income' }), tx('2026-11-01', 500)];
  assert.deepEqual(averageExpense(txs, '2026-10-01', '2026-10-31'), { kurus: tl(17.5), count: 2 });
  assert.equal(averageExpense(txs, '2026-09-01', '2026-09-30'), null);
});

test('busiestCategory picks the category with most expenses, ties go to the bigger total', () => {
  const txs = [tx('2026-10-02', 10, 'market'), tx('2026-10-03', 5, 'market'), tx('2026-10-04', 100, 'fatura'), tx('2026-10-05', 90, 'fatura'), tx('2026-10-06', 900, 'maas', { type: 'income' }), tx('2026-11-01', 1, 'ulasim'), tx('2026-11-02', 1, 'ulasim'), tx('2026-11-03', 1, 'ulasim')];
  assert.deepEqual(busiestCategory(txs, '2026-10-01', '2026-10-31'), { categoryId: 'fatura', count: 2 });
  assert.equal(busiestCategory(txs, '2026-09-01', '2026-09-30'), null);
});

test('biggestIncome finds the largest income in the range, earliest date wins ties', () => {
  const txs = [tx('2026-10-05', 900, 'maas', { type: 'income' }), tx('2026-10-20', 900, 'maas', { type: 'income' }), tx('2026-10-10', 300, 'maas', { type: 'income' }), tx('2026-10-11', 5000), tx('2026-11-01', 9999, 'maas', { type: 'income' })];
  assert.deepEqual(biggestIncome(txs, '2026-10-01', '2026-10-31'), { date: '2026-10-05', kurus: tl(900) });
  assert.equal(biggestIncome(txs, '2026-09-01', '2026-09-30'), null);
});

test('averageIncome averages single incomes, ignoring expenses and other periods', () => {
  const txs = [tx('2026-10-05', 900, 'maas', { type: 'income' }), tx('2026-10-20', 100, 'maas', { type: 'income' }), tx('2026-10-11', 5000), tx('2026-11-01', 9999, 'maas', { type: 'income' })];
  assert.deepEqual(averageIncome(txs, '2026-10-01', '2026-10-31'), { kurus: tl(500), count: 2 });
  assert.equal(averageIncome(txs, '2026-09-01', '2026-09-30'), null);
});

test('incomeDays counts distinct days with income, ignoring expenses and other periods', () => {
  const txs = [tx('2026-10-05', 900, 'maas', { type: 'income' }), tx('2026-10-05', 100, 'maas', { type: 'income' }), tx('2026-10-20', 100, 'maas', { type: 'income' }), tx('2026-10-11', 5000), tx('2026-11-01', 9999, 'maas', { type: 'income' })];
  assert.equal(incomeDays(txs, '2026-10-01', '2026-10-31'), 2);
  assert.equal(incomeDays(txs, '2026-09-01', '2026-09-30'), 0);
});

test('smallestExpense picks the lowest expense, earliest on ties, ignoring income and other periods', () => {
  const txs = [tx('2026-10-05', 50), tx('2026-10-02', 50), tx('2026-10-09', 300), tx('2026-10-03', 1, 'maas', { type: 'income' }), tx('2026-11-01', 2)];
  const r = smallestExpense(txs, '2026-10-01', '2026-10-31');
  assert.equal(r?.date, '2026-10-02');
  assert.equal(smallestExpense(txs, '2026-09-01', '2026-09-30'), null);
});
