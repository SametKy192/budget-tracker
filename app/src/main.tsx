import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Route, Routes } from 'react-router-dom';
import '@fontsource-variable/inter';
import './index.css';
import { StoreProvider } from './state/store.tsx';
import { UiProvider } from './state/ui.tsx';
import { AppShell } from './components/layout/AppShell.tsx';
const Overview = lazy(() => import('./pages/Overview.tsx'));
const Transactions = lazy(() => import('./pages/Transactions.tsx'));
const Budgets = lazy(() => import('./pages/Budgets.tsx'));
const Reports = lazy(() => import('./pages/Reports.tsx'));
const Accounts = lazy(() => import('./pages/Accounts.tsx'));
const Goals = lazy(() => import('./pages/Goals.tsx'));
const Settings = lazy(() => import('./pages/Settings.tsx'));

const root = document.getElementById('root');
if (!root) throw new Error('#root not found');

createRoot(root).render(
  <StrictMode>
    <StoreProvider>
      <UiProvider>
        <HashRouter>
          <Suspense fallback={null}>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<Overview />} />
              <Route path="islemler" element={<Transactions />} />
              <Route path="butceler" element={<Budgets />} />
              <Route path="hesaplar" element={<Accounts />} />
              <Route path="raporlar" element={<Reports />} />
              <Route path="hedefler" element={<Goals />} />
              <Route path="ayarlar" element={<Settings />} />
              <Route path="*" element={<Overview />} />
            </Route>
          </Routes>
          </Suspense>
        </HashRouter>
      </UiProvider>
    </StoreProvider>
  </StrictMode>
);
