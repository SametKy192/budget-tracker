import { useState } from 'react';
import { ArrowLeftRight, HardDrive, Landmark, PiggyBank, type LucideIcon } from 'lucide-react';
import { Button } from '../ui/primitives.tsx';
import { Modal } from '../ui/Modal.tsx';

const STEPS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: ArrowLeftRight, title: 'İşlemleri kaydedin', text: 'Sağ üstteki “Ekle” düğmesiyle gelir ve giderlerinizi girin. Banka ekstrenizi İşlemler sayfasından içe aktarırsanız kategoriler otomatik atanır.' },
  { icon: PiggyBank, title: 'Bütçe ve hedef belirleyin', text: 'Bütçeler sayfasında kategori başına aylık limit koyun; Hedefler sayfasında birikim hedeflerinizin ilerlemesini izleyin.' },
  { icon: Landmark, title: 'Birden fazla hesap ve para birimi', text: 'Hesaplar sayfasında nakit, banka ve döviz hesaplarınızı ekleyin, aralarında transfer yapın. Kurları elle girersiniz; dış istek yapılmaz.' },
  { icon: HardDrive, title: 'Verileriniz bu tarayıcıda', text: 'Hesap gerekmez ama veri başka cihaza taşınmaz. Ayarlar sayfasından düzenli JSON yedeği alın.' },
];

export function TourModal({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);
  const last = step === STEPS.length - 1;
  const { icon: Icon, title, text } = STEPS[step];

  return (
    <Modal
      title="Kısa tanıtım"
      onClose={onClose}
      width={460}
      footer={
        <>
          <span className="text-xs text-muted" aria-live="polite">{step + 1} / {STEPS.length}</span>
          <span className="flex-1" />
          {last ? null : <Button onClick={onClose}>Atla</Button>}
          {step > 0 && <Button onClick={() => setStep(step - 1)}>Geri</Button>}
          <Button variant="primary" onClick={last ? onClose : () => setStep(step + 1)} data-autofocus>{last ? 'Başla' : 'İleri'}</Button>
        </>
      }
    >
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-card bg-subtle text-primary"><Icon size={24} aria-hidden="true" /></span>
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-muted">{text}</p>
      </div>
    </Modal>
  );
}
