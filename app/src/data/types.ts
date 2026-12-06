export type TxType = 'income' | 'expense';
export type PaymentMethod = 'cash' | 'card' | 'bank' | 'other';

export type Currency = 'TRY' | 'USD' | 'EUR';
export const CURRENCIES: Currency[] = ['TRY', 'USD', 'EUR'];
export const CURRENCY_SYMBOL: Record<Currency, string> = { TRY: '₺', USD: '$', EUR: '€' };

export type AccountType = 'cash' | 'bank' | 'card' | 'savings';
export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  cash: 'Nakit',
  bank: 'Banka hesabı',
  card: 'Kredi kartı',
  savings: 'Birikim',
};

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  currency: Currency;
  /** Balance when the account was added, in the account's own currency (minor units). May be negative. */
  openingMinor: number;
}

/** Money moved between two accounts. Not income or expense, so reports ignore it. */
export interface Transfer {
  id: string;
  date: string; // YYYY-MM-DD
  fromId: string;
  toId: string;
  /** Leaves the source account, in its currency. */
  fromMinor: number;
  /** Arrives in the target account, in its currency. */
  toMinor: number;
  note: string;
}

export interface Transaction {
  id: string;
  type: TxType;
  /** Always the TRY value, so every report works in one currency. */
  amountKurus: number;
  accountId: string;
  /** Amount in the account's own currency; only set for non-TRY accounts. */
  foreignMinor?: number;
  categoryId: string;
  date: string; // YYYY-MM-DD, local
  paymentMethod: PaymentMethod;
  note: string;
  recurring: boolean;
  /** Set on copies generated from a recurring template. */
  recurringOf?: string;
}

export interface Category {
  id: string;
  name: string;
  type: TxType;
  icon: string;
  color: string;
}

export interface Budget {
  month: string; // YYYY-MM
  categoryId: string;
  limitKurus: number;
}

export interface Goal {
  id: string;
  name: string;
  targetKurus: number;
  savedKurus: number;
  targetDate: string;
  createdAt: string;
}

export interface UpcomingPayment {
  id: string;
  name: string;
  amountKurus: number;
  dueDate: string;
  paid: boolean;
}

export type Theme = 'light' | 'dark';

export interface Settings {
  theme: Theme;
  defaultBudgetKurus: number;
  /** Keys "templateId:YYYY-MM" of recurring copies the user deleted. */
  skippedRecurring?: string[];
  /** TRY per one unit of the currency, entered by the user. */
  rates: Record<Exclude<Currency, 'TRY'>, number>;
}

export interface AppData {
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
  goals: Goal[];
  upcoming: UpcomingPayment[];
  accounts: Account[];
  transfers: Transfer[];
  settings: Settings;
}

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'Nakit',
  card: 'Kredi Kartı',
  bank: 'Banka / EFT',
  other: 'Diğer',
};
