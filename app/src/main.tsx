import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import '@fontsource-variable/inter';
import './index.css';
import { StoreProvider } from './state/store.tsx';
import { UiProvider } from './state/ui.tsx';
import { AppShell } from './components/layout/AppShell.tsx';
import Overview from './pages/Overview.tsx';
import Transactions from './pages/Transactions.tsx';
import Budgets from './pages/Budgets.tsx';
import Reports from './pages/Reports.tsx';
import Goals from './pages/Goals.tsx';
import Settings from './pages/Settings.tsx';

const root = document.getElementById('root');
if (!root) throw new Error('#root not found');

createRoot(root).render(
  <StrictMode>
    <StoreProvider>
      <UiProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<Overview />} />
              <Route path="islemler" element={<Transactions />} />
              <Route path="butceler" element={<Budgets />} />
              <Route path="raporlar" element={<Reports />} />
              <Route path="hedefler" element={<Goals />} />
              <Route path="ayarlar" element={<Settings />} />
              <Route path="*" element={<Overview />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </UiProvider>
    </StoreProvider>
  </StrictMode>
);
