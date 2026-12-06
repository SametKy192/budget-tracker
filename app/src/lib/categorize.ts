import type { Category, Transaction, TxType } from '../data/types.ts';
import { monthOf, todayStr } from './date.ts';

const FOLD: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };

/** Lower-cases Turkish text and strips accents and punctuation: "Migros Jet #12" -> "migros jet 12". */
export function normalize(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/[çğıöşüâîû]/g, (c) => FOLD[c])
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Typical merchants and words, keyed by the default category ids. Only used when those categories still exist. */
const KEYWORDS: Record<string, string[]> = {
  market: ['migros', 'bim', 'a101', 'sok', 'carrefour', 'carrefoursa', 'market', 'manav', 'kasap', 'bakkal', 'macro', 'tarim kredi'],
  'yeme-icme': ['restoran', 'restaurant', 'lokanta', 'kafe', 'cafe', 'starbucks', 'yemeksepeti', 'getir yemek', 'burger', 'pizza', 'kahve', 'doner', 'kebap', 'mcdonalds', 'dominos', 'simit', 'pastane', 'firin', 'yemek'],
  ulasim: ['akbil', 'istanbulkart', 'otobus', 'metro', 'taksi', 'uber', 'bitaksi', 'benzin', 'akaryakit', 'opet', 'petrol', 'otopark', 'hgs', 'ogs', 'otoyol', 'ulasim', 'marti'],
  faturalar: ['elektrik', 'dogalgaz', 'internet', 'turkcell', 'vodafone', 'turk telekom', 'fatura', 'enerjisa', 'igdas', 'superonline', 'telefon'],
  kira: ['kira', 'aidat'],
  eglence: ['sinema', 'netflix', 'spotify', 'youtube', 'tiyatro', 'konser', 'oyun', 'steam', 'playstation', 'disney', 'exxen', 'bilet'],
  saglik: ['eczane', 'hastane', 'doktor', 'klinik', 'ilac', 'muayene', 'optik', 'dis'],
  egitim: ['kurs', 'okul', 'kitap', 'udemy', 'egitim', 'kirtasiye', 'dershane'],
  giyim: ['zara', 'lcw', 'koton', 'defacto', 'mavi', 'ayakkabi', 'giyim', 'nike', 'adidas', 'mont', 'pantolon'],
  maas: ['maas', 'ucret'],
  'ek-gelir': ['freelance', 'serbest', 'prim', 'ikramiye', 'ek is'],
  burs: ['burs', 'kyk'],
  yatirim: ['faiz', 'temettu', 'hisse', 'fon'],
};

const STOP = new Set(['ve', 'ile', 'icin', 'odeme', 'havale', 'eft', 'fast', 'pos', 'alisveris', 'islem', 'tl', 'try']);

const hasPhrase = (norm: string, kw: string): boolean =>
  ` ${norm} `.includes(` ${kw} `) || (kw.length >= 4 && norm.split(' ').some((t) => t.startsWith(kw)));

export type Categorizer = (note: string, type: TxType) => string | null;

/**
 * Guesses a category from a description: first from how this user categorised the same
 * or similar text before, then from common merchant words.
 */
export function createCategorizer(txs: Transaction[], categories: Category[]): Categorizer {
  const exact = new Map<string, Map<string, number>>();
  const byToken = new Map<string, Map<string, number>>();
  const bump = (m: Map<string, Map<string, number>>, key: string, cat: string) => {
    const inner = m.get(key) ?? new Map<string, number>();
    inner.set(cat, (inner.get(cat) ?? 0) + 1);
    m.set(key, inner);
  };
  for (const t of txs) {
    const n = normalize(t.note);
    if (!n) continue;
    bump(exact, `${t.type}|${n}`, t.categoryId);
    for (const tok of new Set(n.split(' '))) {
      if (tok.length >= 3 && !STOP.has(tok) && !/^\d+$/.test(tok)) bump(byToken, `${t.type}|${tok}`, t.categoryId);
    }
  }
  const top = (m: Map<string, number> | undefined, minShare = 0): string | null => {
    if (!m) return null;
    let best: string | null = null;
    let bestN = 0;
    let total = 0;
    for (const [k, v] of m) {
      total += v;
      if (v > bestN) {
        best = k;
        bestN = v;
      }
    }
    return best !== null && bestN / total >= minShare ? best : null;
  };

  return (note, type) => {
    const n = normalize(note);
    if (!n) return null;
    const valid = new Set(categories.filter((c) => c.type === type).map((c) => c.id));

    const known = top(exact.get(`${type}|${n}`));
    if (known && valid.has(known)) return known;

    const score = new Map<string, number>();
    for (const tok of new Set(n.split(' '))) {
      const cat = top(byToken.get(`${type}|${tok}`), 0.6);
      if (cat && valid.has(cat)) score.set(cat, (score.get(cat) ?? 0) + 1);
    }
    const guess = top(score);
    if (guess) return guess;

    for (const [id, words] of Object.entries(KEYWORDS)) {
      if (valid.has(id) && words.some((w) => hasPhrase(n, w))) return id;
    }
    return null;
  };
}

export interface FrequentTransaction {
  type: TxType;
  note: string;
  categoryId: string;
  accountId: string;
  amountKurus: number;
  count: number;
}

/** Descriptions the user enters again and again in the last 6 months, for one-tap entry. */
export function frequentTransactions(txs: Transaction[], limit = 5, today = todayStr()): FrequentTransaction[] {
  const [y, m] = monthOf(today).split('-').map(Number);
  const from = new Date(y, m - 1 - 6, 1);
  const fromStr = `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, '0')}-01`;
  const groups = new Map<string, { latest: Transaction; count: number }>();
  for (const t of txs) {
    const n = normalize(t.note);
    if (!n || t.date < fromStr || t.foreignMinor !== undefined || t.recurringOf) continue;
    const key = `${t.type}|${n}|${t.categoryId}`;
    const g = groups.get(key);
    if (!g) groups.set(key, { latest: t, count: 1 });
    else {
      g.count += 1;
      if (t.date >= g.latest.date) g.latest = t;
    }
  }
  return [...groups.values()]
    .filter((g) => g.count >= 2)
    .sort((a, b) => b.count - a.count || b.latest.date.localeCompare(a.latest.date))
    .slice(0, limit)
    .map(({ latest, count }) => ({
      type: latest.type, note: latest.note, categoryId: latest.categoryId, accountId: latest.accountId, amountKurus: latest.amountKurus, count,
    }));
}
