import { CircleCheck, TriangleAlert, Undo2, X } from 'lucide-react';
import { useUi } from '../../state/ui.tsx';
import { cx } from './primitives.tsx';

export function ToastHost() {
  const { toast, dismissToast } = useUi();
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex justify-center px-4 pb-[88px] md:pb-6">
      {toast && (
        <div
          key={toast.id}
          className={cx(
            'pointer-events-auto flex max-w-full items-center gap-3 rounded-ctl border px-4 py-3 text-sm font-medium shadow-[0_8px_24px_rgba(0,0,0,0.18)]',
            toast.kind === 'error' ? 'border-expense bg-card text-expense' : 'border-line bg-ink text-bg'
          )}
        >
          {toast.kind === 'error' ? <TriangleAlert size={16} aria-hidden="true" /> : <CircleCheck size={16} aria-hidden="true" />}
          <span className="min-w-0">{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                const run = toast.action?.run;
                dismissToast();
                run?.();
              }}
              className="inline-flex h-8 items-center gap-1 rounded-ctl bg-white/15 px-3 font-semibold hover:bg-white/25"
            >
              <Undo2 size={14} aria-hidden="true" />
              {toast.action.label}
            </button>
          )}
          <button type="button" onClick={dismissToast} aria-label="Bildirimi kapat" className="grid h-8 w-8 place-items-center rounded-ctl opacity-80 hover:opacity-100">
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
