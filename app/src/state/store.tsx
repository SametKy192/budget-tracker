import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { buildDemoData, buildEmptyData } from '../data/seed.ts';
import { localStorageRepository, parseAppData, type Repository } from '../data/repository.ts';
import type { Account, AppData, Category, Currency, Goal, Theme, Transaction, Transfer, UpcomingPayment } from '../data/types.ts';
import { currentMonth, daysInMonth, monthOf, shiftMonth } from '../lib/date.ts';

export type NewTransaction = Omit<Transaction, 'id' | 'recurringOf'>;
export type NewGoal = Omit<Goal, 'id' | 'createdAt' | 'savedKurus'> & { savedKurus?: number };

export type NewAccount = Omit<Account, 'id'>;
export type NewTransfer = Omit<Transfer, 'id'>;

export interface Store {
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  data: AppData;
  retry: () => void;
  addTransaction: (input: NewTransaction) => Transaction;
  updateTransaction: (id: string, input: NewTransaction) => void;
  deleteTransactions: (ids: string[]) => Transaction[];
  restoreTransactions: (txs: Transaction[]) => void;
  setBudget: (month: string, categoryId: string, limitKurus: number) => void;
  copyBudgets: (fromMonth: string, toMonth: string) => number;
  addGoal: (input: NewGoal) => void;
  updateGoal: (id: string, input: NewGoal) => void;
  deleteGoal: (id: string) => Goal | undefined;
  restoreGoal: (goal: Goal) => void;
  addToGoal: (id: string, kurus: number) => void;
  addUpcoming: (input: Omit<UpcomingPayment, 'id' | 'paid'>) => void;
  setUpcomingPaid: (id: string, paid: boolean) => void;
  deleteUpcoming: (id: string) => void;
  addCategory: (input: Omit<Category, 'id'>) => void;
  updateCategory: (id: string, input: Omit<Category, 'id'>) => void;
  /** Returns an error message when the category is in use. */
  deleteCategory: (id: string) => string | null;
  addAccount: (input: NewAccount) => Account;
  updateAccount: (id: string, input: NewAccount) => string | null;
  /** Returns an error message when the account is in use or is the last one. */
  deleteAccount: (id: string) => string | null;
  addTransfer: (input: NewTransfer) => Transfer;
  deleteTransfer: (id: string) => Transfer | undefined;
  restoreTransfer: (transfer: Transfer) => void;
  setRate: (currency: Exclude<Currency, 'TRY'>, rate: number) => void;
  /** Adds many transactions at once (bank statement import). */
  addTransactions: (inputs: NewTransaction[]) => number;
  setTheme: (theme: Theme) => void;
  setDefaultBudget: (kurus: number) => void;
  exportJson: () => string;
  importJson: (text: string) => void;
  loadDemo: () => void;
  clearAll: () => void;
}

const StoreContext = createContext<Store | null>(null);

const uid = (): string => crypto.randomUUID();
const systemTheme = (): Theme => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

/**
 * Recurring transactions: every month after a template's own month (up to this month)
 * gets one copy. Copies the user deleted are remembered so they do not come back.
 */
export function materializeRecurring(data: AppData, upToMonth: string): AppData {
  const skipped = new Set(data.settings.skippedRecurring ?? []);
  const have = new Set(data.transactions.filter((t) => t.recurringOf).map((t) => `${t.recurringOf}:${monthOf(t.date)}`));
  const added: Transaction[] = [];
  for (const t of data.transactions) {
    if (!t.recurring || t.recurringOf) continue;
    const day = Number(t.date.slice(8, 10));
    for (let m = shiftMonth(monthOf(t.date), 1); m <= upToMonth; m = shiftMonth(m, 1)) {
      const key = `${t.id}:${m}`;
      if (have.has(key) || skipped.has(key)) continue;
      added.push({ ...t, id: uid(), recurring: false, recurringOf: t.id, date: `${m}-${String(Math.min(day, daysInMonth(m))).padStart(2, '0')}` });
    }
  }
  return added.length ? { ...data, transactions: [...data.transactions, ...added] } : data;
}

export function StoreProvider({ children, repository = localStorageRepository }: { children: ReactNode; repository?: Repository }) {
  const [status, setStatus] = useState<Store['status']>('loading');
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AppData>(() => buildEmptyData('light'));
  const ref = useRef<AppData>(data);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    repository
      .load()
      .then((stored) => {
        if (cancelled) return;
        // First visit: start empty. The welcome screen offers demo data on request.
        const base = stored ?? buildEmptyData(systemTheme());
        const next = materializeRecurring(base, currentMonth());
        ref.current = next;
        setData(next);
        if (stored === null || next !== base) void repository.save(next);
        setStatus('ready');
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : 'Veriler okunamadı.');
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [repository, attempt]);

  useEffect(() => {
    document.documentElement.dataset.theme = data.settings.theme;
  }, [data.settings.theme]);

  const commit = useCallback(
    (fn: (d: AppData) => AppData) => {
      const next = fn(ref.current);
      ref.current = next;
      setData(next);
      void repository.save(next);
    },
    [repository]
  );

  const store = useMemo<Store>(() => {
    const withRecurring = (d: AppData) => materializeRecurring(d, currentMonth());
    return {
      status,
      error,
      data,
      retry: () => setAttempt((n) => n + 1),

      addTransaction(input) {
        const tx: Transaction = { ...input, id: uid() };
        commit((d) => withRecurring({ ...d, transactions: [...d.transactions, tx] }));
        return tx;
      },
      updateTransaction(id, input) {
        commit((d) => withRecurring({ ...d, transactions: d.transactions.map((t) => (t.id === id ? { ...t, ...input } : t)) }));
      },
      deleteTransactions(ids) {
        const set = new Set(ids);
        const removed = ref.current.transactions.filter((t) => set.has(t.id));
        commit((d) => {
          const skipped = [...(d.settings.skippedRecurring ?? [])];
          for (const t of removed) if (t.recurringOf) skipped.push(`${t.recurringOf}:${monthOf(t.date)}`);
          return { ...d, transactions: d.transactions.filter((t) => !set.has(t.id)), settings: { ...d.settings, skippedRecurring: skipped } };
        });
        return removed;
      },
      restoreTransactions(txs) {
        commit((d) => {
          const keys = new Set(txs.filter((t) => t.recurringOf).map((t) => `${t.recurringOf}:${monthOf(t.date)}`));
          return {
            ...d,
            transactions: [...d.transactions, ...txs],
            settings: { ...d.settings, skippedRecurring: (d.settings.skippedRecurring ?? []).filter((k) => !keys.has(k)) },
          };
        });
      },

      setBudget(month, categoryId, limitKurus) {
        commit((d) => {
          const rest = d.budgets.filter((b) => !(b.month === month && b.categoryId === categoryId));
          return { ...d, budgets: limitKurus > 0 ? [...rest, { month, categoryId, limitKurus }] : rest };
        });
      },
      copyBudgets(fromMonth, toMonth) {
        const source = ref.current.budgets.filter((b) => b.month === fromMonth);
        if (source.length === 0) return 0;
        commit((d) => ({
          ...d,
          budgets: [...d.budgets.filter((b) => b.month !== toMonth), ...source.map((b) => ({ ...b, month: toMonth }))],
        }));
        return source.length;
      },

      addGoal(input) {
        const goal: Goal = { ...input, savedKurus: input.savedKurus ?? 0, id: uid(), createdAt: new Date().toISOString().slice(0, 10) };
        commit((d) => ({ ...d, goals: [...d.goals, goal] }));
      },
      updateGoal(id, input) {
        commit((d) => ({ ...d, goals: d.goals.map((g) => (g.id === id ? { ...g, ...input, savedKurus: input.savedKurus ?? g.savedKurus } : g)) }));
      },
      deleteGoal(id) {
        const goal = ref.current.goals.find((g) => g.id === id);
        commit((d) => ({ ...d, goals: d.goals.filter((g) => g.id !== id) }));
        return goal;
      },
      restoreGoal(goal) {
        commit((d) => ({ ...d, goals: [...d.goals, goal] }));
      },
      addToGoal(id, kurus) {
        commit((d) => ({ ...d, goals: d.goals.map((g) => (g.id === id ? { ...g, savedKurus: g.savedKurus + kurus } : g)) }));
      },

      addUpcoming(input) {
        commit((d) => ({ ...d, upcoming: [...d.upcoming, { ...input, id: uid(), paid: false }] }));
      },
      setUpcomingPaid(id, paid) {
        commit((d) => ({ ...d, upcoming: d.upcoming.map((u) => (u.id === id ? { ...u, paid } : u)) }));
      },
      deleteUpcoming(id) {
        commit((d) => ({ ...d, upcoming: d.upcoming.filter((u) => u.id !== id) }));
      },

      addCategory(input) {
        commit((d) => ({ ...d, categories: [...d.categories, { ...input, id: uid() }] }));
      },
      updateCategory(id, input) {
        commit((d) => ({ ...d, categories: d.categories.map((c) => (c.id === id ? { ...c, ...input } : c)) }));
      },
      deleteCategory(id) {
        const used = ref.current.transactions.filter((t) => t.categoryId === id).length;
        if (used > 0) return `Bu kategoride ${used} işlem var. Önce işlemleri başka bir kategoriye taşıyın veya silin.`;
        commit((d) => ({ ...d, categories: d.categories.filter((c) => c.id !== id), budgets: d.budgets.filter((b) => b.categoryId !== id) }));
        return null;
      },

      addAccount(input) {
        const account: Account = { ...input, id: uid() };
        commit((d) => ({ ...d, accounts: [...d.accounts, account] }));
        return account;
      },
      updateAccount(id, input) {
        const used = ref.current.transactions.some((t) => t.accountId === id) || ref.current.transfers.some((t) => t.fromId === id || t.toId === id);
        const old = ref.current.accounts.find((a) => a.id === id);
        if (old && used && old.currency !== input.currency) return 'Bu hesapta işlem var; para birimi değiştirilemez.';
        commit((d) => ({ ...d, accounts: d.accounts.map((a) => (a.id === id ? { ...a, ...input } : a)) }));
        return null;
      },
      deleteAccount(id) {
        const d = ref.current;
        if (d.accounts.length <= 1) return 'En az bir hesap kalmalı.';
        const n = d.transactions.filter((t) => t.accountId === id).length + d.transfers.filter((t) => t.fromId === id || t.toId === id).length;
        if (n > 0) return `Bu hesapta ${n} işlem/transfer var. Önce onları silin veya başka hesaba taşıyın.`;
        commit((x) => ({ ...x, accounts: x.accounts.filter((a) => a.id !== id) }));
        return null;
      },
      addTransfer(input) {
        const transfer: Transfer = { ...input, id: uid() };
        commit((d) => ({ ...d, transfers: [...d.transfers, transfer] }));
        return transfer;
      },
      deleteTransfer(id) {
        const found = ref.current.transfers.find((t) => t.id === id);
        commit((d) => ({ ...d, transfers: d.transfers.filter((t) => t.id !== id) }));
        return found;
      },
      restoreTransfer(transfer) {
        commit((d) => ({ ...d, transfers: [...d.transfers, transfer] }));
      },
      setRate(currency, rate) {
        commit((d) => ({ ...d, settings: { ...d.settings, rates: { ...d.settings.rates, [currency]: rate } } }));
      },
      addTransactions(inputs) {
        if (inputs.length === 0) return 0;
        commit((d) => withRecurring({ ...d, transactions: [...d.transactions, ...inputs.map((i) => ({ ...i, id: uid() }))] }));
        return inputs.length;
      },

      setTheme(theme) {
        commit((d) => ({ ...d, settings: { ...d.settings, theme } }));
      },
      setDefaultBudget(kurus) {
        commit((d) => ({ ...d, settings: { ...d.settings, defaultBudgetKurus: kurus } }));
      },

      exportJson: () => JSON.stringify(ref.current, null, 2),
      importJson(text) {
        const parsed = parseAppData(text);
        commit(() => materializeRecurring(parsed, currentMonth()));
      },
      loadDemo() {
        commit((d) => ({ ...buildDemoData(), settings: { ...buildDemoData().settings, theme: d.settings.theme } }));
      },
      clearAll() {
        commit((d) => buildEmptyData(d.settings.theme));
        setError(null);
        setStatus('ready');
      },
    };
  }, [status, error, data, commit]);

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}
