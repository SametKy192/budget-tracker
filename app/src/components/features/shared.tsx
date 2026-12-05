import { useMemo, type ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from 'lucide-react';
import type { Category } from '../../data/types.ts';
import { useStore } from '../../state/store.tsx';
import { formatKurus } from '../../lib/money.ts';
import { iconFor } from '../ui/icons.ts';
import { cx } from '../ui/primitives.tsx';

export function useCategoryMap(): Map<string, Category> {
  const { data } = useStore();
  return useMemo(() => new Map(data.categories.map((c) => [c.id, c])), [data.categories]);
}

const FALLBACK: Category = { id: '?', name: 'Silinmiş kategori', type: 'expense', icon: 'Ellipsis', color: '#64748b' };

export function CategoryBadge({ category, size = 32 }: { category: Category | undefined; size?: number }) {
  const c = category ?? FALLBACK;
  const Icon = iconFor(c.icon);
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-ctl"
      style={{ width: size, height: size, color: c.color, background: `color-mix(in srgb, ${c.color} 14%, transparent)` }}
    >
      <Icon size={Math.round(size * 0.5)} />
    </span>
  );
}

export function CategoryLabel({ category }: { category: Category | undefined }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <CategoryBadge category={category} />
      <span className="truncate font-medium">{(category ?? FALLBACK).name}</span>
    </span>
  );
}

/** Long amounts (₺1.250.000,00) shrink instead of breaking the card. */
const amountSize = (text: string): string => (text.length > 13 ? 'text-2xl' : text.length > 10 ? 'text-[28px]' : 'text-[32px]');

export type Tone = 'good' | 'bad' | 'neutral';

export function ChangeLine({ text, direction, tone }: { text: string | null; direction: 'up' | 'down' | 'flat'; tone: Tone }) {
  if (text === null) return <p className="flex h-5 items-center gap-1 text-xs text-muted"><Minus size={14} aria-hidden="true" /> Geçen ay verisi yok</p>;
  const Icon = direction === 'up' ? ArrowUpRight : direction === 'down' ? ArrowDownRight : Minus;
  return (
    <p className={cx('flex h-5 items-center gap-1 text-xs', tone === 'good' ? 'text-income' : tone === 'bad' ? 'text-expense' : 'text-muted')}>
      <Icon size={14} aria-hidden="true" />
      <span className="tnum font-medium">{text}</span>
      <span className="text-muted">geçen aya göre</span>
    </p>
  );
}

export function StatCard({ title, icon: Icon, value, children }: { title: string; icon: LucideIcon; value: string; children: ReactNode }) {
  return (
    <section className="card flex h-full flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-muted">{title}</h2>
        <span className="grid h-8 w-8 place-items-center rounded-ctl bg-subtle text-muted"><Icon size={16} aria-hidden="true" /></span>
      </div>
      <p className={cx('tnum font-bold leading-tight', amountSize(value))}>{value}</p>
      {children}
    </section>
  );
}

/** Change text + direction + colour for a percentage change. `higherIsBad` flips the colour for expenses. */
export function pctChange(pct: number | null, higherIsBad = false): { text: string | null; direction: 'up' | 'down' | 'flat'; tone: Tone } {
  if (pct === null) return { text: null, direction: 'flat', tone: 'neutral' };
  if (pct === 0) return { text: '%0', direction: 'flat', tone: 'neutral' };
  const up = pct > 0;
  return {
    text: `${up ? '+' : '−'}%${Math.abs(pct)}`,
    direction: up ? 'up' : 'down',
    tone: up === higherIsBad ? 'bad' : 'good',
  };
}

interface TooltipEntry {
  name?: string | number;
  value?: unknown;
  color?: string;
}
export function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: readonly TooltipEntry[]; label?: string | number }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-ctl border border-line bg-card px-3 py-2 text-xs shadow-[0_4px_12px_rgba(0,0,0,0.12)]">
      {label !== undefined && <p className="mb-1 font-semibold">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          <span className="text-muted">{p.name}</span>
          <span className="tnum ml-auto pl-3 font-semibold">{formatKurus(Number(p.value ?? 0))}</span>
        </p>
      ))}
    </div>
  );
}

export function BudgetRing({ ratio, status }: { ratio: number; status: 'ok' | 'near' | 'over' }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const color = status === 'over' ? 'var(--expense)' : status === 'near' ? 'var(--warn)' : 'var(--primary)';
  const pct = Math.round(ratio * 100);
  return (
    <div className="relative mx-auto h-[144px] w-[144px]" role="img" aria-label={`Bütçenin yüzde ${pct} kadarı harcandı`}>
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--subtle)" strokeWidth="12" />
        <circle
          cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth="12" strokeLinecap="round"
          strokeDasharray={`${c * Math.min(ratio, 1)} ${c}`} style={{ transition: 'stroke-dasharray 150ms' }}
        />
      </svg>
      <span className="tnum absolute inset-0 grid place-items-center text-2xl font-bold" style={{ color: status === 'ok' ? undefined : color }}>%{pct}</span>
    </div>
  );
}
