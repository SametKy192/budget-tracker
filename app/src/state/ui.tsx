import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Transaction } from '../data/types.ts';
import { currentMonth } from '../lib/date.ts';

export interface ToastAction {
  label: string;
  run: () => void;
}
export interface Toast {
  id: number;
  message: string;
  kind: 'success' | 'error';
  action?: ToastAction;
}

interface UiState {
  month: string;
  setMonth: (m: string) => void;
  toast: Toast | null;
  notify: (message: string, opts?: { kind?: Toast['kind']; action?: ToastAction }) => void;
  dismissToast: () => void;
  /** null = closed, 'new' = add form, Transaction = edit form */
  txModal: 'new' | Transaction | null;
  openAddTransaction: () => void;
  openEditTransaction: (tx: Transaction) => void;
  closeTransactionModal: () => void;
  tourOpen: boolean;
  openTour: () => void;
  closeTour: () => void;
}

const TOUR_KEY = 'budget-tour-seen';
const tourSeen = (): boolean => {
  try {
    return localStorage.getItem(TOUR_KEY) === '1';
  } catch {
    return true; // storage blocked: do not nag on every load
  }
};

const UiContext = createContext<UiState | null>(null);

export function UiProvider({ children }: { children: ReactNode }) {
  const [month, setMonth] = useState(currentMonth());
  const [toast, setToast] = useState<Toast | null>(null);
  const [txModal, setTxModal] = useState<UiState['txModal']>(null);
  const [tourOpen, setTourOpen] = useState(() => !tourSeen());
  const timer = useRef<number>(0);
  const seq = useRef(0);

  const dismissToast = useCallback(() => setToast(null), []);
  const notify = useCallback<UiState['notify']>((message, opts) => {
    window.clearTimeout(timer.current);
    seq.current += 1;
    setToast({ id: seq.current, message, kind: opts?.kind ?? 'success', action: opts?.action });
    timer.current = window.setTimeout(() => setToast(null), opts?.action ? 8000 : 4000);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const value = useMemo<UiState>(
    () => ({
      month, setMonth, toast, notify, dismissToast, txModal,
      openAddTransaction: () => setTxModal('new'),
      openEditTransaction: (tx) => setTxModal(tx),
      closeTransactionModal: () => setTxModal(null),
      tourOpen,
      openTour: () => setTourOpen(true),
      closeTour: () => {
        setTourOpen(false);
        try {
          localStorage.setItem(TOUR_KEY, '1');
        } catch {
          /* ignore: the tour may show again next visit */
        }
      },
    }),
    [month, toast, txModal, tourOpen, notify, dismissToast]
  );
  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

export function useUi(): UiState {
  const v = useContext(UiContext);
  if (!v) throw new Error('useUi must be used inside UiProvider');
  return v;
}
