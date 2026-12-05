export type TxType = 'income' | 'expense';
export type PaymentMethod = 'cash' | 'card' | 'bank' | 'other';

export interface Transaction {
  id: string;
  type: TxType;
  amountKurus: number;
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
}

export interface AppData {
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
  goals: Goal[];
  upcoming: UpcomingPayment[];
  settings: Settings;
}

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'Nakit',
  card: 'Kredi Kartı',
  bank: 'Banka / EFT',
  other: 'Diğer',
};
