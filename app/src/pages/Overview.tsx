import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownCircle, ArrowUpCircle, Percent, Receipt, Wallet } from 'lucide-react';
import { useStore } from '../state/store.tsx';
import { useUi } from '../state/ui.tsx';
import { budgetOverview, changePct, dailyLimit, expenseByCategory, sortTransactions, summarize, trend } from '../lib/calc.ts';
import { currentMonth, monthOf, shiftMonth, todayStr } from '../lib/date.ts';
import { formatKurus } from '../lib/money.ts';
import { Button, Card, CardHeader, EmptyState } from '../components/ui/primitives.tsx';
import { ChangeLine, StatCard, pctChange } from '../components/features/shared.tsx';
import { TransactionsView } from '../components/features/TransactionsView.tsx';
import { BudgetCard, CategoryBreakdownCard, GoalsPreviewCard, TrendCard, UpcomingCard } from '../components/features/widgets.tsx';

export default function Overview() {
  const { data } = useStore();
  const { month, openAddTransaction, openEditTransaction } = useUi();
  const today = todayStr();

  const view = useMemo(() => {
    const cur = summarize(data.transactions, month);
    const prev = summarize(data.transactions, shiftMonth(month, -1));
    const budget = budgetOverview(data.budgets, month, cur.expense, data.settings.defaultBudgetKurus);
    return {
      cur,
      prev,
      budget,
      daily: dailyLimit(budget.remaining, month),
      trend: trend(data.transactions, month, 6),
      shares: expenseByCategory(data.transactions, month),
      recent: sortTransactions(data.transactions.filter((t) => monthOf(t.date) === month), 'date', 'desc').slice(0, 8),
    };
  }, [data, month]);

  const { cur, prev } = view;
  const rate = cur.savingsRate === null ? null : Math.round(cur.savingsRate * 100);
  const prevRate = prev.savingsRate === null ? null : Math.round(prev.savingsRate * 100);
  const rateDiff = rate !== null && prevRate !== null ? rate - prevRate : null;

  const balance = pctChange(changePct(cur.balance, prev.balance));
  const income = pctChange(changePct(cur.income, prev.income));
  const expense = pctChange(changePct(cur.expense, prev.expense), true);

  return (
    <div className="grid grid-cols-12 gap-4 md:gap-6">
      <div className="col-span-12 sm:col-span-6 xl:col-span-3">
        <StatCard title="Bakiye" icon={Wallet} value={formatKurus(cur.balance)}>
          <ChangeLine {...balance} />
        </StatCard>
      </div>
      <div className="col-span-12 sm:col-span-6 xl:col-span-3">
        <StatCard title="Toplam Gelir" icon={ArrowUpCircle} value={formatKurus(cur.income)}>
          <ChangeLine {...income} />
        </StatCard>
      </div>
      <div className="col-span-12 sm:col-span-6 xl:col-span-3">
        <StatCard title="Toplam Gider" icon={ArrowDownCircle} value={formatKurus(cur.expense)}>
          <ChangeLine {...expense} />
        </StatCard>
      </div>
      <div className="col-span-12 sm:col-span-6 xl:col-span-3">
        <StatCard title="Tasarruf Oranı" icon={Percent} value={rate === null ? '—' : `%${rate}`}>
          <ChangeLine
            text={rateDiff === null ? null : rateDiff === 0 ? '0 puan' : `${rateDiff > 0 ? '+' : '−'}${Math.abs(rateDiff)} puan`}
            direction={rateDiff === null || rateDiff === 0 ? 'flat' : rateDiff > 0 ? 'up' : 'down'}
            tone={rateDiff === null || rateDiff === 0 ? 'neutral' : rateDiff > 0 ? 'good' : 'bad'}
          />
        </StatCard>
      </div>

      <div className="col-span-12 min-w-0 lg:col-span-8"><TrendCard data={view.trend} /></div>
      <div className="col-span-12 min-w-0 lg:col-span-4">
        <BudgetCard overview={view.budget} daily={view.daily} isCurrent={month === currentMonth()} />
      </div>

      <div className="col-span-12 min-w-0 lg:col-span-8">
        <Card className="h-full" aria-labelledby="recent-title">
          <CardHeader
            id="recent-title"
            title="Son İşlemler"
            action={<Link to="/islemler" className="text-xs font-medium text-primary hover:underline">Tümünü gör</Link>}
          />
          {view.recent.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="Bu ay işlem yok"
              text="İlk gelir veya giderinizi ekleyerek başlayın."
              action={<Button variant="primary" onClick={openAddTransaction}>İşlem Ekle</Button>}
            />
          ) : (
            <TransactionsView txs={view.recent} variant="compact" onEdit={openEditTransaction} today={today} />
          )}
        </Card>
      </div>
      <div className="col-span-12 min-w-0 lg:col-span-4"><CategoryBreakdownCard shares={view.shares} /></div>

      <div className="col-span-12 min-w-0 lg:col-span-6"><UpcomingCard /></div>
      <div className="col-span-12 min-w-0 lg:col-span-6"><GoalsPreviewCard /></div>
    </div>
  );
}
