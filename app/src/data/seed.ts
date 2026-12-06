import { addDays, currentMonth, daysInMonth, shiftMonth, todayStr } from '../lib/date.ts';
import { DEFAULT_CATEGORIES } from './categories.ts';
import { DEFAULT_ACCOUNT, DEFAULT_RATES } from './accounts.ts';
import type { Account, AppData, Budget, PaymentMethod, Transaction } from './types.ts';

let counter = 0;
const uid = (): string => `seed-${++counter}`;
const tl = (n: number): number => Math.round(n * 100);

type Row = [day: number, type: 'income' | 'expense', categoryId: string, tl: number, note: string, pay: PaymentMethod];

/** Demo accounts: card spending goes on the card, cash on the wallet, the rest on the bank account. */
const ACCOUNT_BY_PAYMENT: Record<PaymentMethod, string> = { bank: 'acc-bank', card: 'acc-card', cash: 'acc-cash', other: 'acc-bank' };

function tx([day, type, categoryId, amount, note, pay]: Row, month: string): Transaction {
  const d = Math.min(day, daysInMonth(month));
  return {
    id: uid(), type, amountKurus: tl(amount), accountId: ACCOUNT_BY_PAYMENT[pay], categoryId, paymentMethod: pay, note, recurring: false,
    date: `${month}-${String(d).padStart(2, '0')}`,
  };
}

/** The current month, exactly as in the product brief (today = the 5th). */
const CURRENT_MONTH: Row[] = [
  [1, 'income', 'maas', 32000, 'Aralık maaşı', 'bank'],
  [2, 'expense', 'kira', 12000, 'Aralık kirası', 'bank'],
  [2, 'income', 'ek-gelir', 4500, 'Freelance iş', 'bank'],
  [3, 'expense', 'market', 1850, 'Haftalık alışveriş', 'card'],
  [4, 'expense', 'eglence', 350, 'Sinema', 'card'],
  [4, 'expense', 'yeme-icme', 780, 'Arkadaşlarla akşam yemeği', 'card'],
  [5, 'expense', 'faturalar', 1400, 'Elektrik + internet', 'bank'],
  [5, 'expense', 'ulasim', 450, 'Aylık ulaşım kartı', 'cash'],
];

/** Previous months: plausible, deterministic variation so charts are not flat. */
const HISTORY: Row[][] = [
  // 5 months ago
  [[1, 'income', 'maas', 30000, 'Maaş', 'bank'], [2, 'expense', 'kira', 11000, 'Kira', 'bank'], [3, 'expense', 'market', 2100, 'Market', 'card'],
   [9, 'expense', 'faturalar', 1650, 'Faturalar', 'bank'], [12, 'expense', 'yeme-icme', 1200, 'Dışarıda yemek', 'card'], [14, 'expense', 'ulasim', 480, 'Ulaşım', 'cash'],
   [18, 'expense', 'eglence', 900, 'Konser', 'card'], [21, 'expense', 'market', 1900, 'Market', 'card'], [25, 'income', 'ek-gelir', 2500, 'Ek iş', 'bank']],
  // 4 months ago
  [[1, 'income', 'maas', 30000, 'Maaş', 'bank'], [2, 'expense', 'kira', 11000, 'Kira', 'bank'], [4, 'expense', 'market', 2300, 'Market', 'card'],
   [8, 'expense', 'faturalar', 1500, 'Faturalar', 'bank'], [11, 'expense', 'saglik', 1450, 'Diş kontrolü', 'card'], [13, 'expense', 'yeme-icme', 1050, 'Dışarıda yemek', 'card'],
   [16, 'expense', 'ulasim', 520, 'Ulaşım', 'cash'], [20, 'expense', 'giyim', 2200, 'Kışlık mont', 'card'], [23, 'expense', 'market', 2050, 'Market', 'card']],
  // 3 months ago
  [[1, 'income', 'maas', 32000, 'Maaş', 'bank'], [2, 'expense', 'kira', 12000, 'Kira', 'bank'], [3, 'expense', 'market', 2400, 'Market', 'card'],
   [7, 'expense', 'faturalar', 1750, 'Faturalar', 'bank'], [10, 'expense', 'egitim', 3200, 'Online kurs', 'card'], [12, 'expense', 'yeme-icme', 1300, 'Dışarıda yemek', 'card'],
   [15, 'expense', 'ulasim', 500, 'Ulaşım', 'cash'], [19, 'expense', 'eglence', 600, 'Tiyatro', 'card'], [22, 'income', 'burs', 3000, 'Burs', 'bank'], [26, 'expense', 'market', 2150, 'Market', 'card']],
  // 2 months ago
  [[1, 'income', 'maas', 32000, 'Maaş', 'bank'], [2, 'expense', 'kira', 12000, 'Kira', 'bank'], [5, 'expense', 'market', 2250, 'Market', 'card'],
   [9, 'expense', 'faturalar', 1800, 'Faturalar', 'bank'], [13, 'expense', 'yeme-icme', 1500, 'Dışarıda yemek', 'card'], [16, 'expense', 'ulasim', 540, 'Ulaşım', 'cash'],
   [20, 'expense', 'eglence', 1100, 'Hafta sonu gezisi', 'card'], [24, 'expense', 'saglik', 800, 'Eczane', 'card'], [27, 'income', 'yatirim', 1800, 'Fon getirisi', 'bank']],
  // last month
  [[1, 'income', 'maas', 32000, 'Maaş', 'bank'], [2, 'expense', 'kira', 12000, 'Kira', 'bank'], [2, 'income', 'ek-gelir', 3500, 'Freelance iş', 'bank'],
   [4, 'expense', 'market', 2350, 'Market', 'card'], [8, 'expense', 'faturalar', 1900, 'Faturalar', 'bank'], [11, 'expense', 'yeme-icme', 1400, 'Dışarıda yemek', 'card'],
   [15, 'expense', 'ulasim', 560, 'Ulaşım', 'cash'], [18, 'expense', 'eglence', 750, 'Sinema ve oyun', 'card'], [22, 'expense', 'market', 2100, 'Market', 'card'],
   [25, 'expense', 'giyim', 1350, 'Ayakkabı', 'card'], [28, 'expense', 'diger-gider', 500, 'Hediye', 'cash']],
];

const LIMITS: [string, number][] = [
  ['kira', 12000], ['market', 5000], ['faturalar', 2000], ['yeme-icme', 2500], ['ulasim', 1500], ['eglence', 1000], ['diger-gider', 1000],
];

export function buildDemoData(): AppData {
  counter = 0;
  const month = currentMonth();
  const transactions: Transaction[] = [];
  HISTORY.forEach((rows, i) => {
    const m = shiftMonth(month, i - HISTORY.length);
    rows.forEach((r) => transactions.push(tx(r, m)));
  });
  CURRENT_MONTH.forEach((r) => transactions.push(tx(r, month)));

  const budgets: Budget[] = [];
  for (const m of [shiftMonth(month, -1), month]) {
    LIMITS.forEach(([categoryId, amount]) => budgets.push({ month: m, categoryId, limitKurus: tl(amount) }));
  }

  const today = todayStr();
  const accounts: Account[] = [
    { id: 'acc-bank', name: 'Maaş hesabı', type: 'bank', currency: 'TRY', openingMinor: tl(15000) },
    { id: 'acc-card', name: 'Kredi kartı', type: 'card', currency: 'TRY', openingMinor: 0 },
    { id: 'acc-cash', name: 'Cüzdan', type: 'cash', currency: 'TRY', openingMinor: tl(6000) },
    { id: 'acc-usd', name: 'Dolar birikimi', type: 'savings', currency: 'USD', openingMinor: 120000 },
  ];
  return {
    accounts,
    transfers: [
      { id: 'tr-usd', date: addDays(today, -20), fromId: 'acc-bank', toId: 'acc-usd', fromMinor: tl(10000), toMinor: 23800, note: 'Dolar aldım' },
      // Monthly credit-card payments from the salary account.
      ...HISTORY.map((_, i) => ({
        id: `tr-card-${i}`, date: `${shiftMonth(month, i - HISTORY.length)}-20`, fromId: 'acc-bank', toId: 'acc-card',
        fromMinor: tl(8000), toMinor: tl(8000), note: 'Kart ödemesi',
      })),
    ],
    transactions,
    categories: DEFAULT_CATEGORIES,
    budgets,
    goals: [
      { id: 'goal-1', name: 'Acil durum fonu', targetKurus: tl(90000), savedKurus: tl(42000), targetDate: addDays(today, 240), createdAt: addDays(today, -180) },
      { id: 'goal-2', name: 'Yeni laptop', targetKurus: tl(45000), savedKurus: tl(18500), targetDate: addDays(today, 120), createdAt: addDays(today, -90) },
      { id: 'goal-3', name: 'Tatil', targetKurus: tl(30000), savedKurus: tl(9000), targetDate: addDays(today, 200), createdAt: addDays(today, -60) },
    ],
    upcoming: [
      { id: 'up-1', name: 'Kredi kartı asgari ödeme', amountKurus: tl(3800), dueDate: addDays(today, 3), paid: false },
      { id: 'up-2', name: 'Sigorta primi', amountKurus: tl(2150), dueDate: addDays(today, 10), paid: false },
      { id: 'up-3', name: 'Spor salonu üyeliği', amountKurus: tl(950), dueDate: addDays(today, 15), paid: false },
    ],
    settings: { theme: 'light', defaultBudgetKurus: tl(25000), rates: { ...DEFAULT_RATES } },
  };
}

export function buildEmptyData(theme: AppData['settings']['theme']): AppData {
  return {
    transactions: [], categories: DEFAULT_CATEGORIES, budgets: [], goals: [], upcoming: [],
    accounts: [{ ...DEFAULT_ACCOUNT }], transfers: [],
    settings: { theme, defaultBudgetKurus: 0, rates: { ...DEFAULT_RATES } },
  };
}
