import type { TxType } from '../data/types.ts';
import { normalize } from './categorize.ts';

export interface StatementRow {
  date: string;
  type: TxType;
  amountKurus: number;
  note: string;
}

export interface StatementResult {
  rows: StatementRow[];
  /** Data rows that had no usable date or amount. */
  skipped: number;
  error?: string;
}

/** Splits CSV text into rows of cells. Handles quotes, doubled quotes and the three usual delimiters. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '');
  const delimiter = detectDelimiter(src);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      if (row.some((x) => x.trim() !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== '')) rows.push(row);
  return rows;
}

function detectDelimiter(src: string): string {
  const counts: Record<string, number> = { ';': 0, ',': 0, '\t': 0 };
  let quoted = false;
  let lines = 0;
  for (let i = 0; i < src.length && lines < 6; i++) {
    const c = src[i];
    if (c === '"') quoted = !quoted;
    else if (!quoted && c in counts) counts[c]++;
    else if (!quoted && c === '\n') lines++;
  }
  return counts[';'] >= counts[','] && counts[';'] >= counts['\t'] && counts[';'] > 0 ? ';' : counts['\t'] > counts[','] ? '\t' : ',';
}

/** "05.12.2026", "5/12/2026 14:03", "2026-12-05" -> "2026-12-05"; null when not a real date. */
export function parseLooseDate(input: string): string | null {
  const s = input.trim();
  let y: number, m: number, d: number;
  let r = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?!\d)/.exec(s);
  if (r) [d, m, y] = [+r[1], +r[2], +r[3]];
  else if ((r = /^(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/.exec(s))) [y, m, d] = [+r[1], +r[2], +r[3]];
  else return null;
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Signed amount in kuruş from "-1.234,56 TL", "1,234.56", "(250,00)", "250,00-". NaN when unreadable. */
export function parseLooseAmount(input: string): number {
  let s = input.trim().replace(/\s|₺|TL|TRY/gi, '');
  if (!s) return NaN;
  let negative = false;
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1); }
  if (s.endsWith('-')) { negative = true; s = s.slice(0, -1); }
  if (s.startsWith('-')) { negative = true; s = s.slice(1); }
  else if (s.startsWith('+')) s = s.slice(1);
  if (!/^[\d.,]+$/.test(s)) return NaN;

  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  let decimalAt = -1;
  if (lastDot >= 0 && lastComma >= 0) decimalAt = Math.max(lastDot, lastComma);
  else if (lastComma >= 0) decimalAt = s.length - lastComma - 1 <= 2 ? lastComma : -1;
  else if (lastDot >= 0) decimalAt = s.length - lastDot - 1 <= 2 && s.indexOf('.') === lastDot ? lastDot : -1;
  const whole = (decimalAt >= 0 ? s.slice(0, decimalAt) : s).replace(/[.,]/g, '');
  const frac = decimalAt >= 0 ? s.slice(decimalAt + 1) : '';
  if (!/^\d+$/.test(whole || '0') || (frac !== '' && !/^\d+$/.test(frac))) return NaN;
  const value = Math.round(Number(`${whole || '0'}.${frac || '0'}`) * 100);
  return negative ? -value : value;
}

const has = (cell: string, ...words: string[]): boolean => words.some((w) => cell.includes(w));

interface Columns {
  date: number;
  desc: number;
  amount: number;
  debit: number;
  credit: number;
}

function findColumns(cells: string[]): Columns | null {
  const n = cells.map(normalize);
  const idx = (pred: (c: string) => boolean): number => n.findIndex(pred);
  const date = idx((c) => c === 'tarih' || c === 'islem tarihi') >= 0 ? idx((c) => c === 'tarih' || c === 'islem tarihi') : idx((c) => has(c, 'tarih', 'date'));
  const amount = idx((c) => has(c, 'tutar', 'amount', 'miktar') && !has(c, 'bakiye', 'balance'));
  const debit = idx((c) => has(c, 'borc', 'cikis', 'debit', 'gider') && !has(c, 'bakiye'));
  const credit = idx((c) => has(c, 'alacak', 'giris', 'credit', 'gelir') && !has(c, 'bakiye'));
  const descPreferred = idx((c) => has(c, 'aciklama', 'description', 'detay'));
  const desc = descPreferred >= 0 ? descPreferred : idx((c) => has(c, 'islem', 'ack', 'banka') && !has(c, 'tarih', 'tutar'));
  if (date < 0 || (amount < 0 && debit < 0 && credit < 0)) return null;
  return { date, desc, amount, debit, credit };
}

/** Reads a bank statement exported as CSV. Looks for the header row, so lines above it are ignored. */
export function parseStatement(text: string): StatementResult {
  const table = parseCsv(text);
  let headerAt = -1;
  let cols: Columns | null = null;
  for (let i = 0; i < Math.min(table.length, 40) && !cols; i++) {
    cols = findColumns(table[i]);
    if (cols) headerAt = i;
  }
  if (!cols) {
    return { rows: [], skipped: 0, error: 'Sütunlar tanınamadı. Dosyada “Tarih”, “Açıklama” ve “Tutar” (ya da “Borç” / “Alacak”) başlıkları olmalı.' };
  }

  const rows: StatementRow[] = [];
  let skipped = 0;
  for (const r of table.slice(headerAt + 1)) {
    const date = parseLooseDate(r[cols.date] ?? '');
    let signed = NaN;
    if (cols.amount >= 0) signed = parseLooseAmount(r[cols.amount] ?? '');
    if ((!Number.isFinite(signed) || signed === 0) && (cols.debit >= 0 || cols.credit >= 0)) {
      const debit = cols.debit >= 0 ? Math.abs(parseLooseAmount(r[cols.debit] ?? '')) : NaN;
      const credit = cols.credit >= 0 ? Math.abs(parseLooseAmount(r[cols.credit] ?? '')) : NaN;
      if (Number.isFinite(debit) && debit > 0) signed = -debit;
      else if (Number.isFinite(credit) && credit > 0) signed = credit;
    }
    if (!date || !Number.isFinite(signed) || signed === 0 || Math.abs(signed) > 1e13) {
      // Totals or footers have neither; blank rows were dropped already.
      if (r.some((c) => c.trim() !== '') && (date || Number.isFinite(signed))) skipped++;
      continue;
    }
    const note = (cols.desc >= 0 ? r[cols.desc] ?? '' : '').replace(/\s+/g, ' ').trim().slice(0, 120);
    rows.push({ date, type: signed < 0 ? 'expense' : 'income', amountKurus: Math.abs(signed), note });
  }
  if (rows.length === 0) return { rows, skipped, error: 'Dosyada içe aktarılabilecek işlem bulunamadı.' };
  return { rows, skipped };
}
