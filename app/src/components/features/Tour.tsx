import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '../ui/primitives.tsx';

/** `targets` are `data-tour` keys, tried in order; the first one that is on screen wins. */
const STEPS: { targets: string[]; title: string; text: string }[] = [
  { targets: ['add'], title: 'İşlem ekleyin', text: 'Gelir ve giderlerinizi buradan kaydedin. Banka ekstrenizi İşlemler sayfasından içe aktarabilirsiniz.' },
  { targets: ['nav/butceler'], title: 'Bütçeler', text: 'Kategori başına aylık harcama limiti belirleyin ve ilerlemeyi izleyin.' },
  { targets: ['nav/hesaplar', 'more'], title: 'Hesaplar', text: 'Nakit, banka ve döviz hesaplarınızı ekleyin, aralarında transfer yapın.' },
  { targets: ['nav/ayarlar', 'more'], title: 'Ayarlar ve yedek', text: 'Verileriniz yalnızca bu tarayıcıda saklanır. Buradan düzenli JSON yedeği alın.' },
];

interface Found {
  key: string;
  rect: DOMRect;
}

function findTarget(targets: string[]): Found | null {
  for (const key of targets) {
    for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${key}"]`)) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) return { key, rect };
    }
  }
  return null;
}

const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), Math.max(min, max));

export function Tour({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [found, setFound] = useState<Found | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const last = step === STEPS.length - 1;
  const { targets, title, text } = STEPS[step];

  useLayoutEffect(() => {
    const update = () => setFound(findTarget(targets));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [targets]);

  useEffect(() => {
    nextRef.current?.focus();
  }, [step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(320, vw - 24);
  let pos: React.CSSProperties = { left: (vw - width) / 2, top: vh / 3 };
  if (found) {
    const r = found.rect;
    if (r.right < 300 && vw >= 768) pos = { left: r.right + 14, top: clamp(r.top, 12, vh - 200) };
    else if (r.top > vh / 2) pos = { left: clamp(r.left + r.width / 2 - width / 2, 12, vw - width - 12), bottom: vh - r.top + 14 };
    else pos = { left: clamp(r.left + r.width / 2 - width / 2, 12, vw - width - 12), top: r.bottom + 14 };
  }
  const pad = 4;

  return (
    <div className="fixed inset-0 z-[60]">
      {found ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute rounded-ctl ring-2 ring-primary"
          style={{
            left: found.rect.left - pad,
            top: found.rect.top - pad,
            width: found.rect.width + pad * 2,
            height: found.rect.height + pad * 2,
            boxShadow: '0 0 0 9999px rgba(0,0,0,0.5)',
          }}
        />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 bg-black/50" />
      )}
      <div
        role="dialog"
        aria-label="Kısa tanıtım"
        style={{ width, ...pos }}
        className="absolute rounded-card border border-line bg-card p-4 shadow-[0_8px_24px_rgba(0,0,0,0.25)]"
      >
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="mt-1 text-sm text-muted">
          {text}
          {found?.key === 'more' && ' Bu sayfa “Daha fazla” menüsünde.'}
        </p>
        <div className="mt-3 flex items-center gap-2">
          <span className="text-xs text-muted" aria-live="polite">{step + 1} / {STEPS.length}</span>
          <span className="flex-1" />
          {!last && <Button onClick={onClose} className="h-8 px-3 text-xs">Atla</Button>}
          {step > 0 && <Button onClick={() => setStep(step - 1)} className="h-8 px-3 text-xs">Geri</Button>}
          <Button ref={nextRef} variant="primary" onClick={last ? onClose : () => setStep(step + 1)} className="h-8 px-3 text-xs">
            {last ? 'Başla' : 'İleri'}
          </Button>
        </div>
      </div>
    </div>
  );
}
