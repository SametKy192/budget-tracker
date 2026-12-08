import type { Account, AccountType, AppData, Currency, PaymentMethod, Transaction, Transfer } from './types.ts';

export const DEFAULT_ACCOUNT: Account = { id: 'acc-main', name: 'Ana Hesap', type: 'bank', currency: 'TRY', openingMinor: 0 };
export const DEFAULT_RATES: AppData['settings']['rates'] = { USD: 42, EUR: 49 };

/** Payment method recorded for a transaction made on this kind of account. */
export const PAYMENT_FOR_ACCOUNT: Record<AccountType, PaymentMethod> = { cash: 'cash', card: 'card', bank: 'bank', savings: 'other' };

/** TRY per one unit of `currency`. */
export const rateOf = (rates: AppData['settings']['rates'], currency: Currency): number => (currency === 'TRY' ? 1 : rates[currency]);

/** Converts an amount in `currency` minor units to TRY kuruş. */
export const toKurus = (minor: number, currency: Currency, rates: AppData['settings']['rates']): number =>
  Math.round(minor * rateOf(rates, currency));

/** The transaction's amount in its account's own currency. */
export const ownMinor = (t: Transaction): number => t.foreignMinor ?? t.amountKurus;

/** Balance of one account, in its own currency. */
export function accountBalance(account: Account, txs: Transaction[], transfers: Transfer[]): number {
  let sum = account.openingMinor;
  for (const t of txs) if (t.accountId === account.id) sum += t.type === 'income' ? ownMinor(t) : -ownMinor(t);
  for (const tr of transfers) {
    if (tr.toId === account.id) sum += tr.toMinor;
    if (tr.fromId === account.id) sum -= tr.fromMinor;
  }
  return sum;
}

/** Sum of every account at the user's rates, in TRY kuruş. */
export function netWorthKurus(data: Pick<AppData, 'accounts' | 'transactions' | 'transfers' | 'settings'>): number {
  return data.accounts.reduce(
    (s, a) => s + toKurus(accountBalance(a, data.transactions, data.transfers), a.currency, data.settings.rates),
    0
  );
}

/**
 * Net worth at the end of each given month (YYYY-MM), at today's rates. Opening balances count from
 * the start, since accounts have no creation date.
 */
export function netWorthHistory(
  data: Pick<AppData, 'accounts' | 'transactions' | 'transfers' | 'settings'>,
  months: string[]
): { month: string; kurus: number }[] {
  return months.map((month) => {
    const until = (date: string) => date.slice(0, 7) <= month;
    return netWorthKurus({
      ...data,
      transactions: data.transactions.filter((t) => until(t.date)),
      transfers: data.transfers.filter((t) => until(t.date)),
    });
  }).map((kurus, i) => ({ month: months[i], kurus }));
}
