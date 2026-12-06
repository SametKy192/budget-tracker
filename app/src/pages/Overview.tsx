import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownCircle, ArrowUpCircle, Database, HardDrive, Percent, Plus, Receipt, Upload, Wallet } from 'lucide-react';
import { useStore } from '../state/store.tsx';
import { useUi } from '../state/ui.tsx';
import { budgetOverview, changePct, dailyLimit, expenseByCategory, sortTransactions, summarize, trend } from '../lib/calc.ts';
import { currentMonth, monthOf, shiftMonth, todayStr } from '../lib/date.ts';
import { formatKurus } from '../lib/money.ts';
import { buildInsights } from '../lib/insights.ts';
import { InsightsCard } from '../components/features/InsightsCard.tsx';
import { Button, Card, CardHeader, EmptyState } from '../components/ui/primitives.tsx';
import { ChangeLine, StatCard, pctChange } from '../components/features/shared.tsx';
import { TransactionsView } from '../components/features/TransactionsView.tsx';
import { BudgetCard, CategoryBreakdownCard, GoalsPreviewCard, TrendCard, UpcomingCard } from '../components/features/widgets.tsx';

function Welcome() {
  const store = useStore();
  const { openAddTransaction, notify } = useUi();
  return (
    <Card className="mx-auto max-w-2xl" aria-labelledby="welcome-title">
      <div className="flex flex-col items-center gap-4 px-2 py-6 text-center md:py-10">
        <span className="grid h-14 w-14 place-items-center rounded-card bg-primary text-primary-fg"><Wallet size={28} aria-hidden="true" /></span>
        <div>
          <h2 id="welcome-title" className="text-xl font-bold">Bütçe Takip’e hoş geldiniz</h2>
          <p className="mt-2 text-muted">Gelir ve giderlerinizi kaydedin, aylık bütçenizi ve birikim hedeflerinizi tek yerden takip edin.</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="primary" icon={Plus} onClick={openAddTransaction}>İlk işlemini ekle</Button>
          <Button
            icon={Database}
            onClick={() => {
              store.loadDemo();
              notify('Örnek veriler yüklendi. Ayarlar’dan istediğiniz zaman silebilirsiniz.');
            }}
          >
            Örnek verilerle dene
          </Button>
        </div>
        <div className="mt-2 flex max-w-md items-start gap-3 rounded-ctl bg-subtle p-3 text-left text-xs text-muted">
          <HardDrive size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p>Verileriniz yalnızca bu tarayıcıda saklanır; hesap gerekmez. Tarayıcı verisini temizlerseniz veya başka bir cihaz kullanırsanız görünmez. Düzenli yedek almak için Ayarlar’daki JSON dışa aktarmayı kullanın.</p>
        </div>
        <Link to="/ayarlar" className="inline-flex items-center gap-2 text-xs font-medium text-primary hover:underline"><Upload size={14} aria-hidden="true" /> Yedekten geri yükle</Link>
      </div>
    </Card>
  );
}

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
      insights: buildInsights(data, month, today),
      recent: sortTransactions(data.transactions.filter((t) => monthOf(t.date) === month), 'date', 'desc').slice(0, 8),
    };
  }, [data, month]);

  const isEmpty = data.transactions.length === 0 && data.goals.length === 0 && data.upcoming.length === 0 && data.budgets.length === 0;
  if (isEmpty) return <Welcome />;

  const { cur, prev } = view;
  const rate = cur.savingsRate === null ? null : Math.round(cur.savingsRate * 100);
  const prevRate = prev.savingsRate === null ? null : Math.round(prev.savingsRate * 100);
  const rateDiff = rate !== null && prevRate !== null ? rate - prevRate : null;

  const balance = pctChange(changePct(cur.balance, prev.balance));
  const income = pctChange(changePct(cur.income, prev.income));
  const expense = pctChange(changePct(cur.expense, prev.expense), true);

  return (
    <div className="grid grid-cols-12 gap-4">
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

      {view.insights.length > 0 && <div className="col-span-12"><InsightsCard insights={view.insights} /></div>}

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
