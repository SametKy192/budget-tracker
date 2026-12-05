import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Check, CircleCheck, PiggyBank, Plus, Target, Trash2, TriangleAlert, Undo2, CalendarClock } from 'lucide-react';
import type { Goal, UpcomingPayment } from '../../data/types.ts';
import { useStore } from '../../state/store.tsx';
import { useUi } from '../../state/ui.tsx';
import { STATUS_LABEL, type BudgetOverview, type CategoryShare, type TrendPoint } from '../../lib/calc.ts';
import { dayMonthWeekday, monthShort, shortDate, todayStr } from '../../lib/date.ts';
import { formatCompactKurus, formatKurus } from '../../lib/money.ts';
import { Badge, Button, Card, CardHeader, EmptyState, IconButton, ProgressBar, cx } from '../ui/primitives.tsx';
import { BudgetRing, CategoryBadge, ChartTooltip, useCategoryMap } from './shared.tsx';
import { UpcomingModal } from './modals.tsx';

const AXIS_TICK = { fill: 'var(--muted)', fontSize: 12 };

export function TrendCard({ data, title = 'Son 6 Ay' }: { data: TrendPoint[]; title?: string }) {
  const rows = data.map((d) => ({ label: monthShort(d.month), Gelir: d.income, Gider: d.expense }));
  return (
    <Card className="h-full" aria-labelledby="trend-title">
      <CardHeader id="trend-title" title={title} />
      <div role="img" aria-label={`${title} gelir ve gider grafiği`} className="h-[272px] min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 4, right: 8, left: 0, bottom: 0 }} barGap={4}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS_TICK} />
            <YAxis tickFormatter={formatCompactKurus} tickLine={false} axisLine={false} width={64} tick={AXIS_TICK} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--subtle)' }} />
            <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: 'var(--muted)', paddingTop: 8 }} />
            <Bar dataKey="Gelir" fill="var(--income)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
            <Bar dataKey="Gider" fill="var(--expense)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

export function BudgetCard({ overview, daily, isCurrent }: { overview: BudgetOverview; daily: number | null; isCurrent: boolean }) {
  const over = overview.status === 'over';
  return (
    <Card className="h-full" aria-labelledby="budget-title">
      <CardHeader id="budget-title" title="Aylık Bütçe" action={overview.limit > 0 ? <Badge tone={over ? 'over' : overview.status === 'near' ? 'warn' : 'ok'}>{STATUS_LABEL[overview.status]}</Badge> : undefined} />
      {overview.limit === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title="Bütçe belirlenmedi"
          text="Bu ay için harcama limitlerinizi belirleyin."
          action={<Link to="/butceler" className="inline-flex h-10 items-center rounded-ctl border border-line px-4 text-sm font-medium hover:bg-subtle">Bütçe belirle</Link>}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <BudgetRing ratio={overview.ratio} status={overview.status} />
          {over && (
            <p role="alert" className="flex items-center justify-center gap-2 font-semibold text-expense">
              <TriangleAlert size={16} aria-hidden="true" /> Bütçe aşıldı
            </p>
          )}
          <dl className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted">Harcanan</dt><dd className="tnum font-medium">{formatKurus(overview.spent)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Toplam bütçe</dt><dd className="tnum font-medium">{formatKurus(overview.limit)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">{over ? 'Aşılan tutar' : 'Kalan'}</dt><dd className={cx('tnum font-medium', over && 'text-expense')}>{formatKurus(Math.abs(overview.remaining))}</dd></div>
            {isCurrent && daily !== null && (
              <div className="flex justify-between gap-3"><dt className="text-muted">Günlük harcanabilir</dt><dd className="tnum font-medium">{formatKurus(daily)}</dd></div>
            )}
          </dl>
        </div>
      )}
    </Card>
  );
}

const OTHER_COLOR = '#94a3b8';

export function CategoryBreakdownCard({ shares }: { shares: CategoryShare[] }) {
  const cats = useCategoryMap();
  const items = useMemo(() => {
    const top = shares.slice(0, 5).map((s) => ({ key: s.categoryId, name: cats.get(s.categoryId)?.name ?? 'Silinmiş kategori', color: cats.get(s.categoryId)?.color ?? OTHER_COLOR, total: s.total, pct: s.pct, category: cats.get(s.categoryId) }));
    const rest = shares.slice(5);
    if (rest.length > 0) {
      const total = rest.reduce((a, b) => a + b.total, 0);
      top.push({ key: 'other', name: 'Diğer kategoriler', color: OTHER_COLOR, total, pct: rest.reduce((a, b) => a + b.pct, 0), category: undefined });
    }
    return top;
  }, [shares, cats]);

  return (
    <Card className="h-full" aria-labelledby="cat-title">
      <CardHeader id="cat-title" title="Kategori Dağılımı" />
      {items.length === 0 ? (
        <EmptyState icon={PiggyBank} title="Henüz gider yok" text="Bu ay gider eklediğinizde dağılım burada görünür." />
      ) : (
        <div className="flex flex-col gap-4">
          <div role="img" aria-label="Giderlerin kategoriye göre dağılımı" className="h-[148px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={items} dataKey="total" nameKey="name" innerRadius={44} outerRadius={68} startAngle={90} endAngle={-270} stroke="var(--card)" strokeWidth={2} isAnimationActive={false}>
                  {items.map((i) => <Cell key={i.key} fill={i.color} />)}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="flex flex-col gap-3">
            {items.map((i) => (
              <li key={i.key} className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: i.color }} aria-hidden="true" />
                    <span className="truncate">{i.name}</span>
                  </span>
                  <span className="tnum shrink-0 text-right">
                    <span className="font-medium">{formatKurus(i.total)}</span>
                    <span className="ml-2 text-xs text-muted">%{i.pct}</span>
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                  <div className="h-full rounded-full" style={{ width: `${i.pct}%`, background: i.color }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

function UpcomingRow({ u }: { u: UpcomingPayment }) {
  const store = useStore();
  const { notify } = useUi();
  const overdue = !u.paid && u.dueDate < todayStr();
  return (
    <li className="flex min-h-16 items-center gap-3 border-b border-line py-2 last:border-0">
      <span className={cx('grid h-8 w-8 shrink-0 place-items-center rounded-ctl', u.paid ? 'bg-income/10 text-income' : 'bg-subtle text-muted')}>
        {u.paid ? <CircleCheck size={16} aria-hidden="true" /> : <CalendarClock size={16} aria-hidden="true" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cx('break-words font-medium', u.paid && 'text-muted line-through')}>{u.name}</p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          {dayMonthWeekday(u.dueDate)}
          {overdue && <Badge tone="over">Gecikti</Badge>}
          {u.paid && <Badge tone="ok">Ödendi</Badge>}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3">
        <span className="tnum font-semibold">{formatKurus(u.amountKurus)}</span>
        <span className="flex items-center gap-1">
          <Button
            className="h-8 shrink-0 px-3 text-xs"
            icon={u.paid ? Undo2 : Check}
            onClick={() => store.setUpcomingPaid(u.id, !u.paid)}
            aria-label={`${u.name}: ${u.paid ? 'ödenmedi olarak işaretle' : 'ödendi işaretle'}`}
            title={u.paid ? 'Ödenmedi olarak işaretle' : 'Ödendi işaretle'}
          >
            <span className="hidden 2xl:inline">{u.paid ? 'Geri al' : 'Ödendi işaretle'}</span>
          </Button>
          <IconButton
            icon={Trash2}
            label={`${u.name} ödemesini sil`}
            className="h-8 w-8"
            onClick={() => {
              store.deleteUpcoming(u.id);
              notify('Ödeme silindi.', { action: { label: 'Geri al', run: () => store.addUpcoming({ name: u.name, amountKurus: u.amountKurus, dueDate: u.dueDate }) } });
            }}
          />
        </span>
      </div>
    </li>
  );
}

export function UpcomingCard() {
  const { data } = useStore();
  const [adding, setAdding] = useState(false);
  const items = [...data.upcoming].sort((a, b) => Number(a.paid) - Number(b.paid) || a.dueDate.localeCompare(b.dueDate));
  return (
    <Card className="h-full" aria-labelledby="up-title">
      <CardHeader id="up-title" title="Yaklaşan Ödemeler" action={<Button icon={Plus} onClick={() => setAdding(true)} className="h-8 px-3 text-xs">Ekle</Button>} />
      {items.length === 0 ? (
        <EmptyState icon={CalendarClock} title="Yaklaşan ödeme yok" text="Fatura ve taksitlerinizi ekleyerek vadelerini kaçırmayın." />
      ) : (
        <ul>{items.map((u) => <UpcomingRow key={u.id} u={u} />)}</ul>
      )}
      {adding && <UpcomingModal onClose={() => setAdding(false)} />}
    </Card>
  );
}

export function GoalProgress({ goal }: { goal: Goal }) {
  const pct = goal.targetKurus > 0 ? (goal.savedKurus / goal.targetKurus) * 100 : 0;
  const done = goal.savedKurus >= goal.targetKurus;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <p className="truncate font-medium">{goal.name}</p>
        <p className="tnum shrink-0 text-xs text-muted">%{Math.min(100, Math.round(pct))}</p>
      </div>
      <ProgressBar value={pct} tone={done ? 'primary' : 'primary'} label={`${goal.name} ilerlemesi`} />
      <p className="flex flex-wrap justify-between gap-x-3 text-xs text-muted">
        <span className="tnum">{done ? 'Hedefe ulaşıldı' : `Kalan ${formatKurus(goal.targetKurus - goal.savedKurus)}`}</span>
        <span>Hedef: {shortDate(goal.targetDate)}</span>
      </p>
    </div>
  );
}

export function GoalsPreviewCard() {
  const { data } = useStore();
  return (
    <Card className="h-full" aria-labelledby="goals-title">
      <CardHeader id="goals-title" title="Birikim Hedefleri" action={<Link to="/hedefler" className="text-xs font-medium text-primary hover:underline">Tümünü gör</Link>} />
      {data.goals.length === 0 ? (
        <EmptyState icon={Target} title="Henüz hedef yok" text="Birikim hedefi ekleyerek ilerlemenizi takip edin." action={<Link to="/hedefler" className="inline-flex h-10 items-center rounded-ctl border border-line px-4 text-sm font-medium hover:bg-subtle">Hedef ekle</Link>} />
      ) : (
        <ul className="flex flex-col gap-4">
          {data.goals.slice(0, 3).map((g) => <li key={g.id}><GoalProgress goal={g} /></li>)}
        </ul>
      )}
    </Card>
  );
}

