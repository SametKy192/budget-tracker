const fmt = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' });
const fmtCompact = new Intl.NumberFormat('tr-TR', { notation: 'compact', maximumFractionDigits: 1 });

/** 1967000 -> "₺19.670,00" */
export const formatKurus = (kurus: number): string => fmt.format(kurus / 100);

/** Short form for chart axes: 3200000 -> "₺32 B". */
export const formatCompactKurus = (kurus: number): string => `₺${fmtCompact.format(kurus / 100)}`;

/** Accepts "1250", "1250,5", "1.250,50" and "1250.50". Returns kuruş or NaN. */
export function parseToKurus(input: string): number {
  const s = input.trim().replace(/\s/g, '').replace(/₺/g, '');
  if (!s) return NaN;
  let normalized: string;
  if (s.includes(',')) normalized = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) normalized = s.replace(/\./g, '');
  else normalized = s;
  if (!/^\d+(\.\d+)?$/.test(normalized)) return NaN;
  return Math.round(Number(normalized) * 100);
}

/** 125050 -> "1250,50" for editing in an input. */
export const kurusToInput = (kurus: number): string => (kurus / 100).toFixed(2).replace('.', ',');

export const percent = (part: number, total: number): number => (total > 0 ? Math.round((part / total) * 100) : 0);
