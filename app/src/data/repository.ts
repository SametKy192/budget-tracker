import type { AppData } from './types.ts';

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

function isAppData(v: unknown): v is AppData {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    Array.isArray(o.transactions) && Array.isArray(o.categories) && Array.isArray(o.budgets) &&
    Array.isArray(o.goals) && Array.isArray(o.upcoming) && typeof o.settings === 'object' && o.settings !== null
  );
}

export function parseAppData(json: string): AppData {
  const parsed: unknown = JSON.parse(json);
  if (!isAppData(parsed)) throw new Error('Dosya geçerli bir Bütçe Takip yedeği değil.');
  return parsed;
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
