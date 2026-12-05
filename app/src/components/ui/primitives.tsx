import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export const cx = (...parts: (string | false | null | undefined)[]): string => parts.filter(Boolean).join(' ');

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const VARIANT: Record<Variant, string> = {
  primary: 'bg-primary text-primary-fg border-transparent hover:opacity-90 active:opacity-80',
  secondary: 'bg-card text-ink border-line hover:bg-subtle active:bg-line',
  ghost: 'bg-transparent text-muted border-transparent hover:bg-subtle hover:text-ink active:bg-line',
  danger: 'bg-card text-expense border-line hover:bg-subtle active:bg-line',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  icon?: LucideIcon;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', icon: Icon, className, children, type = 'button', ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        'inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-ctl border px-4 text-sm font-medium transition-colors duration-150 disabled:opacity-50',
        VARIANT[variant],
        className
      )}
      {...rest}
    >
      {Icon && <Icon size={16} aria-hidden="true" />}
      {children}
    </button>
  );
});

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon;
  label: string;
  variant?: Variant;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon: Icon, label, variant = 'ghost', className, type = 'button', ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-ctl border transition-colors duration-150 disabled:opacity-50',
        VARIANT[variant],
        className
      )}
      {...rest}
    >
      <Icon size={18} aria-hidden="true" />
    </button>
  );
});

export function Card({ className, children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={cx('card', className)} {...rest}>
      {children}
    </section>
  );
}

export function CardHeader({ title, action, id }: { title: string; action?: ReactNode; id?: string }) {
  return (
    <header className="mb-3 flex min-h-[32px] items-center justify-between gap-3">
      <h2 id={id} className="text-base font-semibold">{title}</h2>
      {action}
    </header>
  );
}

export function ProgressBar({ value, tone = 'primary', label }: { value: number; tone?: 'primary' | 'warn' | 'expense'; label: string }) {
  const pct = Math.max(0, Math.min(100, value));
  const color = tone === 'primary' ? 'bg-primary' : tone === 'warn' ? 'bg-warn' : 'bg-expense';
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} className="h-2 w-full overflow-hidden rounded-full bg-subtle">
      <div className={cx('h-full rounded-full transition-[width] duration-150', color)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Badge({ tone, children }: { tone: 'ok' | 'warn' | 'over' | 'neutral'; children: ReactNode }) {
  const styles = {
    ok: 'bg-income/10 text-income',
    warn: 'bg-warn/10 text-warn',
    over: 'bg-expense/10 text-expense',
    neutral: 'bg-subtle text-muted',
  }[tone];
  return <span className={cx('inline-flex h-6 items-center rounded-full px-2 text-xs font-medium', styles)}>{children}</span>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cx('animate-pulse rounded-ctl bg-subtle', className)} />;
}

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-card bg-subtle text-muted">
        <Icon size={24} aria-hidden="true" />
      </span>
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="max-w-sm text-muted">{text}</p>
      {action}
    </div>
  );
}

export function Field({ label, htmlFor, error, hint, children }: { label: string; htmlFor: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={htmlFor} className="text-xs font-medium text-muted">{label}</label>
      {children}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && (
        <p id={`${htmlFor}-error`} role="alert" className="text-xs font-medium text-expense">{error}</p>
      )}
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label, full }: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label: string;
  full?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cx('inline-flex gap-1 rounded-ctl bg-subtle p-1', full && 'flex w-full')}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'h-8 rounded-[6px] px-3 text-sm font-medium transition-colors duration-150',
            full && 'flex-1',
            value === o.value ? 'bg-card text-ink shadow-card' : 'text-muted hover:text-ink'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
