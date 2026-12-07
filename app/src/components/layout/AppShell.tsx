import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ArrowLeftRight, ChartColumn, Landmark, ChevronLeft, ChevronRight, Ellipsis, LayoutDashboard, Moon, PiggyBank, Plus, Settings, Sun, Target, TriangleAlert,
  Wallet, type LucideIcon,
} from 'lucide-react';
import { useStore } from '../../state/store.tsx';
import { useUi } from '../../state/ui.tsx';
import { currentMonth, monthLabel, shiftMonth } from '../../lib/date.ts';
import { Button, IconButton, Skeleton, cx } from '../ui/primitives.tsx';
import { Modal } from '../ui/Modal.tsx';
import { ToastHost } from '../ui/ToastHost.tsx';
import { TransactionModal } from '../features/TransactionModal.tsx';
import { Tour } from '../features/Tour.tsx';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  title: string;
  description: string;
}

const NAV: NavItem[] = [
  { to: '/', label: 'Genel Bakış', icon: LayoutDashboard, title: 'Genel Bakış', description: 'Bu ayki gelir, gider ve bütçe durumunuz tek bakışta.' },
  { to: '/islemler', label: 'İşlemler', icon: ArrowLeftRight, title: 'İşlemler', description: 'Tüm gelir ve giderlerinizi arayın, filtreleyin ve düzenleyin.' },
  { to: '/butceler', label: 'Bütçeler', icon: PiggyBank, title: 'Bütçeler', description: 'Kategori bazında aylık harcama limitlerinizi yönetin.' },
  { to: '/hesaplar', label: 'Hesaplar', icon: Landmark, title: 'Hesaplar', description: 'Hesaplarınızın bakiyesini, transferleri ve döviz kurlarını yönetin.' },
  { to: '/raporlar', label: 'Raporlar', icon: ChartColumn, title: 'Raporlar', description: 'Gelir, gider ve birikim trendlerinizi dönem dönem inceleyin.' },
  { to: '/hedefler', label: 'Hedefler', icon: Target, title: 'Hedefler', description: 'Birikim hedeflerinizin ilerlemesini takip edin.' },
  { to: '/ayarlar', label: 'Ayarlar', icon: Settings, title: 'Ayarlar', description: 'Görünüm, kategoriler ve verilerinizi yönetin.' },
];

function ThemeToggle({ compact }: { compact?: boolean }) {
  const { data, setTheme } = useStore();
  const dark = data.settings.theme === 'dark';
  const Icon = dark ? Sun : Moon;
  const label = dark ? 'Açık temaya geç' : 'Koyu temaya geç';
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      aria-label={label}
      title={label}
      className={cx(
        'flex h-10 items-center gap-3 rounded-ctl text-sm font-medium text-muted transition-colors duration-150 hover:bg-subtle hover:text-ink',
        compact ? 'w-full justify-center xl:justify-start xl:px-3' : 'w-full px-3'
      )}
    >
      <Icon size={18} aria-hidden="true" />
      <span className={compact ? 'hidden xl:inline' : ''}>{dark ? 'Açık tema' : 'Koyu tema'}</span>
    </button>
  );
}

function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[72px] flex-col border-r border-line bg-card md:flex xl:w-[248px]">
      <div className="flex h-16 items-center justify-center gap-3 px-3 xl:justify-start xl:px-6">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-ctl bg-primary text-primary-fg">
          <Wallet size={18} aria-hidden="true" />
        </span>
        <span className="hidden text-base font-bold xl:inline">Bütçe Takip</span>
      </div>
      <nav aria-label="Ana menü" className="flex flex-1 flex-col gap-1 px-3 py-3">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            aria-label={label}
            title={label}
            data-tour={`nav${to}`}
            className={({ isActive }) =>
              cx(
                'flex h-10 items-center justify-center gap-3 rounded-ctl border-l-2 text-sm font-medium transition-colors duration-150 xl:justify-start xl:px-3',
                isActive ? 'border-primary bg-subtle text-ink' : 'border-transparent text-muted hover:bg-subtle hover:text-ink'
              )
            }
          >
            <Icon size={18} aria-hidden="true" />
            <span className="hidden xl:inline">{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-line p-3">
        <ThemeToggle compact />
      </div>
    </aside>
  );
}

function BottomNav() {
  const { openAddTransaction } = useUi();
  const [more, setMore] = useState(false);
  const tab = (item: NavItem) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.to === '/'}
      data-tour={`nav${item.to}`}
      className={({ isActive }) =>
        cx('flex h-full flex-col items-center justify-center gap-1 text-xs font-medium', isActive ? 'text-primary' : 'text-muted')
      }
    >
      <item.icon size={20} aria-hidden="true" />
      {item.label}
    </NavLink>
  );
  return (
    <>
      <nav aria-label="Alt menü" className="fixed inset-x-0 bottom-0 z-30 grid h-16 grid-cols-5 items-center border-t border-line bg-card md:hidden">
        {tab(NAV[0])}
        {tab(NAV[1])}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={openAddTransaction}
            aria-label="İşlem ekle"
            data-tour="add"
            className="-mt-6 grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-fg shadow-[0_4px_12px_rgba(0,0,0,0.2)] transition-opacity duration-150 hover:opacity-90"
          >
            <Plus size={24} aria-hidden="true" />
          </button>
        </div>
        {tab(NAV[2])}
        <button type="button" data-tour="more" onClick={() => setMore(true)} className="flex h-full flex-col items-center justify-center gap-1 text-xs font-medium text-muted">
          <Ellipsis size={20} aria-hidden="true" />
          Daha fazla
        </button>
      </nav>
      {more && (
        <Modal title="Daha fazla" onClose={() => setMore(false)}>
          <div className="flex flex-col gap-1">
            {NAV.slice(3).map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMore(false)}
                className="flex h-12 items-center gap-3 rounded-ctl px-3 text-sm font-medium hover:bg-subtle"
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </NavLink>
            ))}
            <ThemeToggle />
          </div>
        </Modal>
      )}
    </>
  );
}

function MonthSwitcher() {
  const { month, setMonth } = useUi();
  return (
    <div role="group" aria-label="Ay seçici" className="inline-flex items-center gap-1">
      <IconButton variant="secondary" icon={ChevronLeft} label="Önceki ay" onClick={() => setMonth(shiftMonth(month, -1))} />
      <span aria-live="polite" className="min-w-[144px] text-center text-sm font-semibold capitalize">{monthLabel(month)}</span>
      <IconButton variant="secondary" icon={ChevronRight} label="Sonraki ay" onClick={() => setMonth(shiftMonth(month, 1))} />
    </div>
  );
}

function PageHeader() {
  const { pathname } = useLocation();
  const { month, setMonth, openAddTransaction } = useUi();
  const item = NAV.find((n) => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to))) ?? NAV[0];
  return (
    <header className="mb-4 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold">{item.title}</h1>
        <p className="mt-1 text-muted">{item.description}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <MonthSwitcher />
        <Button onClick={() => setMonth(currentMonth())} disabled={month === currentMonth()}>Bu ay</Button>
        <Button variant="primary" icon={Plus} onClick={openAddTransaction} data-tour="add" className="hidden md:inline-flex">İşlem Ekle</Button>
      </div>
    </header>
  );
}

function LoadingSkeleton() {
  return (
    <div aria-busy="true" aria-label="Yükleniyor" className="grid grid-cols-12 gap-4">
      {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="col-span-12 h-[132px] sm:col-span-6 xl:col-span-3" />)}
      <Skeleton className="col-span-12 h-[340px] lg:col-span-8" />
      <Skeleton className="col-span-12 h-[340px] lg:col-span-4" />
    </div>
  );
}

function Gate() {
  const { status, error, retry, clearAll } = useStore();
  if (status === 'loading') return <LoadingSkeleton />;
  if (status === 'error') {
    return (
      <div className="card flex flex-col items-center gap-4 py-12 text-center" role="alert">
        <span className="grid h-12 w-12 place-items-center rounded-card bg-expense/10 text-expense"><TriangleAlert size={24} aria-hidden="true" /></span>
        <h2 className="text-base font-semibold">Verileriniz okunamadı</h2>
        <p className="max-w-md text-muted">{error ?? 'Beklenmeyen bir hata oluştu.'} Tarayıcı verisi bozulmuş olabilir.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={retry}>Tekrar dene</Button>
          <Button variant="danger" onClick={clearAll}>Verileri sıfırla</Button>
        </div>
      </div>
    );
  }
  return <Outlet />;
}

export function AppShell() {
  const { txModal, tourOpen, closeTour } = useUi();
  const { status } = useStore();
  return (
    <>
      <Sidebar />
      <div className="md:pl-[72px] xl:pl-[248px]">
        <main data-testid="content" className="w-full px-4 pb-[112px] pt-4 md:px-6 md:pb-8 lg:px-8">
          <PageHeader />
          <Gate />
        </main>
      </div>
      <BottomNav />
      {txModal && <TransactionModal />}
      {tourOpen && status === 'ready' && !txModal && <Tour onClose={closeTour} />}
      <ToastHost />
    </>
  );
}
