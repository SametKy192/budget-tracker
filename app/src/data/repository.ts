import { DEFAULT_ACCOUNT, DEFAULT_RATES } from './accounts.ts';
import { CURRENCIES, type Account, type AccountType, type AppData, type Budget, type Category, type Currency, type Goal, type PaymentMethod, type Transaction, type Transfer, type TxType, type UpcomingPayment } from './types.ts';

/**
 * The only thing the rest of the app knows about storage.
 * Swap `localStorageRepository` for a REST-backed implementation later; nothing else changes.
 */
export interface Repository {
  /** Resolves with null when nothing has been stored yet. */
  load(): Promise<AppData | null>;
  save(data: AppData): Promise<void>;
  clear(): Promise<void>;
}

const KEY = 'butce-takip:v1';

const MAX_ITEMS = 100_000;
const MAX_KURUS = 1e13;
const PAYMENTS: PaymentMethod[] = ['cash', 'card', 'bank', 'other'];
const ACCOUNT_TYPES: AccountType[] = ['cash', 'bank', 'card', 'savings'];

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const fail = (what: string): never => {
  throw new Error(`Dosya geçerli bir Bütçe Takip yedeği değil (${what}).`);
};

const str = (o: Rec, k: string, max = 200): string => {
  const v = o[k];
  return typeof v === 'string' && v.length <= max ? v : fail(k);
};
const id = (o: Rec, k = 'id'): string => {
  const v = str(o, k, 100);
  return v === '' ? fail(k) : v;
};
const kurus = (o: Rec, k: string): number => {
  const v = o[k];
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= MAX_KURUS ? v : fail(k);
};
const signedKurus = (o: Rec, k: string): number => {
  const v = o[k];
  return typeof v === 'number' && Number.isSafeInteger(v) && Math.abs(v) <= MAX_KURUS ? v : fail(k);
};
const currency = (o: Rec, k: string): Currency => {
  const v = o[k];
  return CURRENCIES.includes(v as Currency) ? (v as Currency) : fail(k);
};
const date = (o: Rec, k: string): string => {
  const v = str(o, k, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return fail(k);
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? v : fail(k);
};
const month = (o: Rec, k: string): string => {
  const v = str(o, k, 7);
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : fail(k);
};
const txType = (o: Rec, k: string): TxType => {
  const v = o[k];
  return v === 'income' || v === 'expense' ? v : fail(k);
};
const bool = (o: Rec, k: string): boolean => (typeof o[k] === 'boolean' ? (o[k] as boolean) : fail(k));

function list<T>(v: unknown, what: string, one: (r: Rec) => T): T[] {
  if (!Array.isArray(v) || v.length > MAX_ITEMS) return fail(what);
  return v.map((r) => (isRec(r) ? one(r) : fail(what)));
}

/** Validates and rebuilds the data field by field, so unknown keys never reach the app. */
function validate(root: unknown): AppData {
  if (!isRec(root)) return fail('kök');
  const settings = isRec(root.settings) ? root.settings : fail('settings');
  const theme = settings.theme;
  const skipped = settings.skippedRecurring;
  if (skipped !== undefined && (!Array.isArray(skipped) || skipped.length > MAX_ITEMS || skipped.some((s) => typeof s !== 'string' || s.length > 120)))
    fail('skippedRecurring');

  // Backups from before accounts existed: everything goes to one default account.
  const accounts: Account[] =
    root.accounts === undefined
      ? [{ ...DEFAULT_ACCOUNT }]
      : list(root.accounts, 'accounts', (a): Account => {
          const type = a.type;
          return {
            id: id(a), name: str(a, 'name', 100), currency: currency(a, 'currency'), openingMinor: signedKurus(a, 'openingMinor'),
            type: ACCOUNT_TYPES.includes(type as AccountType) ? (type as AccountType) : fail('type'),
          };
        });
  if (accounts.length === 0) fail('accounts');
  const accountIds = new Set(accounts.map((a) => a.id));
  if (accountIds.size !== accounts.length) fail('accounts');
  const fallbackAccount = accounts[0].id;

  const rates = settings.rates === undefined ? { ...DEFAULT_RATES } : isRec(settings.rates) ? settings.rates : fail('rates');
  const rate = (k: 'USD' | 'EUR'): number => {
    const v = rates[k];
    return typeof v === 'number' && Number.isFinite(v) && v > 0 && v < 1e6 ? v : fail(`rates.${k}`);
  };

  return {
    accounts,
    transfers: root.transfers === undefined ? [] : list(root.transfers, 'transfers', (t): Transfer => {
      const fromId = str(t, 'fromId', 100);
      const toId = str(t, 'toId', 100);
      if (!accountIds.has(fromId) || !accountIds.has(toId) || fromId === toId) fail('transfers');
      const fromMinor = kurus(t, 'fromMinor');
      const toMinor = kurus(t, 'toMinor');
      if (fromMinor === 0 || toMinor === 0) fail('transfers');
      return { id: id(t), date: date(t, 'date'), fromId, toId, fromMinor, toMinor, note: str(t, 'note', 200) };
    }),
    transactions: list(root.transactions, 'transactions', (t): Transaction => {
      const payment = t.paymentMethod;
      const tx: Transaction = {
        id: id(t),
        type: txType(t, 'type'),
        amountKurus: kurus(t, 'amountKurus'),
        accountId: t.accountId === undefined ? fallbackAccount : accountIds.has(str(t, 'accountId', 100)) ? (t.accountId as string) : fallbackAccount,
        categoryId: str(t, 'categoryId', 100),
        date: date(t, 'date'),
        paymentMethod: PAYMENTS.includes(payment as PaymentMethod) ? (payment as PaymentMethod) : fail('paymentMethod'),
        note: str(t, 'note', 1000),
        recurring: bool(t, 'recurring'),
      };
      if (t.foreignMinor !== undefined) tx.foreignMinor = kurus(t, 'foreignMinor');
      if (t.recurringOf !== undefined) tx.recurringOf = str(t, 'recurringOf', 100);
      return tx;
    }),
    categories: list(root.categories, 'categories', (c): Category => {
      const color = str(c, 'color', 9);
      if (!/^#[0-9a-fA-F]{3,8}$/.test(color)) fail('color');
      return { id: id(c), name: str(c, 'name', 100), type: txType(c, 'type'), icon: str(c, 'icon', 50), color };
    }),
    budgets: list(root.budgets, 'budgets', (b): Budget => ({
      month: month(b, 'month'), categoryId: str(b, 'categoryId', 100), limitKurus: kurus(b, 'limitKurus'),
    })),
    goals: list(root.goals, 'goals', (g): Goal => ({
      id: id(g), name: str(g, 'name', 100), targetKurus: kurus(g, 'targetKurus'), savedKurus: kurus(g, 'savedKurus'),
      targetDate: date(g, 'targetDate'), createdAt: str(g, 'createdAt', 40),
    })),
    upcoming: list(root.upcoming, 'upcoming', (u): UpcomingPayment => ({
      id: id(u), name: str(u, 'name', 100), amountKurus: kurus(u, 'amountKurus'), dueDate: date(u, 'dueDate'), paid: bool(u, 'paid'),
    })),
    settings: {
      theme: theme === 'light' || theme === 'dark' ? theme : fail('theme'),
      defaultBudgetKurus: kurus(settings, 'defaultBudgetKurus'),
      rates: { USD: rate('USD'), EUR: rate('EUR') },
      ...(skipped !== undefined ? { skippedRecurring: skipped as string[] } : {}),
    },
  };
}

export function parseAppData(json: string): AppData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return fail('JSON okunamadı');
  }
  return validate(parsed);
}

export const localStorageRepository: Repository = {
  async load() {
    const raw = localStorage.getItem(KEY);
    return raw === null ? null : parseAppData(raw);
  },
  async save(data) {
    localStorage.setItem(KEY, JSON.stringify(data));
  },
  async clear() {
    localStorage.removeItem(KEY);
  },
};
