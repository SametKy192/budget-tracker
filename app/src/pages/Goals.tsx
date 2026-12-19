import { useState } from 'react';
import { Pencil, PiggyBank, Plus, Target, Trash2 } from 'lucide-react';
import type { Goal } from '../data/types.ts';
import { useStore } from '../state/store.tsx';
import { useUi } from '../state/ui.tsx';
import { daysUntil, estimateCompletion, goalsProgress, monthlyNeed, nextGoalDeadline, sortGoals, totalMonthlyNeed } from '../lib/calc.ts';
import { longDate, shortDate, todayStr } from '../lib/date.ts';
import { formatKurus } from '../lib/money.ts';
import { Badge, Button, Card, EmptyState, IconButton, ProgressBar } from '../components/ui/primitives.tsx';
import { AddToGoalModal, GoalModal } from '../components/features/modals.tsx';

function GoalCard({ goal, onAdd, onEdit, onDelete }: { goal: Goal; onAdd: () => void; onEdit: () => void; onDelete: () => void }) {
  const pct = goal.targetKurus > 0 ? (goal.savedKurus / goal.targetKurus) * 100 : 0;
  const done = goal.savedKurus >= goal.targetKurus;
  const estimate = estimateCompletion(goal);
  const need = monthlyNeed(goal);
  const daysLeft = daysUntil(goal.targetDate, todayStr());
  const late = !done && estimate !== null && estimate > goal.targetDate;
  return (
    <Card className="flex flex-col gap-4" aria-label={goal.name}>
      <header className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 truncate text-base font-semibold">{goal.name}</h3>
        {done ? <Badge tone="ok">Tamamlandı</Badge> : late ? <Badge tone="warn">Geride</Badge> : <Badge tone="neutral">Devam ediyor</Badge>}
      </header>
      <div>
        <p className="tnum text-2xl font-bold leading-tight">{formatKurus(goal.savedKurus)}</p>
        <p className="tnum mt-1 text-xs text-muted">{formatKurus(goal.targetKurus)} hedefin %{Math.min(100, Math.round(pct))}’i</p>
      </div>
      <ProgressBar value={pct} label={`${goal.name} ilerlemesi`} />
      <dl className="flex flex-col gap-2 text-sm">
        <div className="flex justify-between gap-3"><dt className="text-muted">Kalan</dt><dd className="tnum font-medium">{formatKurus(Math.max(0, goal.targetKurus - goal.savedKurus))}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-muted">Hedef tarih</dt><dd className="font-medium">{shortDate(goal.targetDate)}</dd></div>
        {!done && (
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Kalan süre</dt>
            <dd className={daysLeft < 0 ? 'tnum font-medium text-expense' : 'tnum font-medium'}>{daysLeft < 0 ? `${-daysLeft} gün geçti` : daysLeft === 0 ? 'Bugün' : `${daysLeft} gün`}</dd>
          </div>
        )}
        {need && (
          <div className="flex justify-between gap-3">
            <dt className="text-muted">{need.overdue ? 'Hedef tarihi geçti' : 'Aylık gereken'}</dt>
            <dd className={need.overdue ? 'tnum font-medium text-expense' : 'tnum font-medium'}>{need.overdue ? `${formatKurus(need.perMonthKurus)} kaldı` : `${formatKurus(need.perMonthKurus)} × ${need.months} ay`}</dd>
          </div>
        )}
        <div className="flex justify-between gap-3">
          <dt className="text-muted">Tahmini tamamlanma</dt>
          <dd className="text-right font-medium">{done ? 'Tamamlandı' : estimate === null ? '—' : shortDate(estimate)}</dd>
        </div>
      </dl>
      <div className="mt-auto flex items-center gap-2">
        <Button icon={Plus} onClick={onAdd} className="flex-1" disabled={done}>Para Ekle</Button>
        <IconButton variant="secondary" icon={Pencil} label={`${goal.name} hedefini düzenle`} onClick={onEdit} />
        <IconButton variant="secondary" icon={Trash2} label={`${goal.name} hedefini sil`} onClick={onDelete} />
      </div>
    </Card>
  );
}

export default function Goals() {
  const store = useStore();
  const { notify } = useUi();
  const [editing, setEditing] = useState<Goal | 'new' | null>(null);
  const [adding, setAdding] = useState<Goal | null>(null);
  const goals = store.data.goals;
  const totalSaved = goals.reduce((s, g) => s + g.savedKurus, 0);
  const totalTarget = goals.reduce((s, g) => s + g.targetKurus, 0);
  const progress = goalsProgress(goals);
  const monthly = totalMonthlyNeed(goals);
  const nextGoal = nextGoalDeadline(goals);
  const nextDays = nextGoal ? daysUntil(nextGoal.targetDate, todayStr()) : 0;

  const remove = (g: Goal) => {
    const removed = store.deleteGoal(g.id);
    notify(`${g.name} hedefi silindi.`, { action: { label: 'Geri al', run: () => removed && store.restoreGoal(removed) } });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="tnum text-muted">
          {goals.length > 0 ? `${goals.length} hedef · toplam ${formatKurus(totalSaved)} / ${formatKurus(totalTarget)} (%${progress.percent}) · ${progress.done} tamamlandı${monthly.perMonthKurus > 0 ? ` · aylık toplam gereken ${formatKurus(monthly.perMonthKurus)}` : ''} · bugün ${longDate(todayStr())}` : 'Henüz bir hedefiniz yok.'}
        </p>
        <Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>Yeni Hedef</Button>
        {nextGoal && (
          <p className="tnum w-full text-sm text-muted">
            En yakın hedef: {nextGoal.name} · {shortDate(nextGoal.targetDate)} · {nextDays < 0 ? `${-nextDays} gün geçti` : nextDays === 0 ? 'bugün' : `${nextDays} gün kaldı`}
          </p>
        )}
      </div>

      {goals.length === 0 ? (
        <Card>
          <EmptyState icon={Target} title="Henüz hedef yok" text="Acil durum fonu, tatil ya da yeni bir cihaz için birikim hedefi oluşturun." action={<Button variant="primary" icon={PiggyBank} onClick={() => setEditing('new')}>İlk hedefi ekle</Button>} />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {sortGoals(goals).map((g) => (
            <GoalCard key={g.id} goal={g} onAdd={() => setAdding(g)} onEdit={() => setEditing(g)} onDelete={() => remove(g)} />
          ))}
        </div>
      )}

      {editing && <GoalModal goal={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {adding && <AddToGoalModal goal={adding} onClose={() => setAdding(null)} />}
    </div>
  );
}
