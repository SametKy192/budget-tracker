import { useRef, useState, type FormEvent } from 'react';
import { Database, Download, Info, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import type { Category, TxType } from '../data/types.ts';
import { CATEGORY_COLORS } from '../data/categories.ts';
import { useStore } from '../state/store.tsx';
import { useUi } from '../state/ui.tsx';
import { formatKurus, kurusToInput, parseToKurus } from '../lib/money.ts';
import { Button, Card, CardHeader, Field, IconButton, Segmented, cx } from '../components/ui/primitives.tsx';
import { ConfirmDialog, Modal } from '../components/ui/Modal.tsx';
import { ICON_NAMES, iconFor } from '../components/ui/icons.ts';
import { CategoryBadge } from '../components/features/shared.tsx';

function CategoryModal({ category, onClose }: { category?: Category; onClose: () => void }) {
  const store = useStore();
  const { notify } = useUi();
  const [name, setName] = useState(category?.name ?? '');
  const [type, setType] = useState<TxType>(category?.type ?? 'expense');
  const [icon, setIcon] = useState(category?.icon ?? 'Ellipsis');
  const [color, setColor] = useState(category?.color ?? CATEGORY_COLORS[0]);
  const [error, setError] = useState<string>();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Kategoriye bir ad verin.');
    const input = { name: name.trim(), type, icon, color };
    if (category) store.updateCategory(category.id, input);
    else store.addCategory(input);
    notify(category ? 'Kategori güncellendi.' : 'Kategori eklendi.');
    onClose();
  };

  return (
    <Modal
      title={category ? 'Kategoriyi Düzenle' : 'Yeni Kategori'}
      onClose={onClose}
      footer={<><span className="flex-1" /><Button onClick={onClose}>Vazgeç</Button><Button variant="primary" type="submit" form="cat-form">Kaydet</Button></>}
    >
      <form id="cat-form" onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Ad" htmlFor="cat-name" error={error}>
          <input id="cat-name" data-autofocus className="field-ctl" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? 'cat-name-error' : undefined} />
        </Field>
        {!category && (
          <Segmented full label="Tür" value={type} onChange={setType} options={[{ value: 'expense', label: 'Gider' }, { value: 'income', label: 'Gelir' }]} />
        )}
        <div className="flex flex-col gap-2">
          <span id="cat-icon-label" className="text-xs font-medium text-muted">İkon</span>
          <div role="radiogroup" aria-labelledby="cat-icon-label" className="grid grid-cols-6 gap-2">
            {ICON_NAMES.map((n) => {
              const Icon = iconFor(n);
              return (
                <button key={n} type="button" role="radio" aria-checked={icon === n} aria-label={n} onClick={() => setIcon(n)}
                  className={cx('grid h-10 place-items-center rounded-ctl border transition-colors duration-150', icon === n ? 'border-primary bg-subtle' : 'border-line text-muted hover:bg-subtle')}>
                  <Icon size={18} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span id="cat-color-label" className="text-xs font-medium text-muted">Renk</span>
          <div role="radiogroup" aria-labelledby="cat-color-label" className="flex flex-wrap gap-2">
            {CATEGORY_COLORS.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={`Renk ${c}`} onClick={() => setColor(c)}
                className={cx('h-8 w-8 rounded-full border-2', color === c ? 'border-ink' : 'border-transparent')} style={{ background: c }} />
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-ctl border border-line p-3">
          <CategoryBadge category={{ id: 'preview', name, type, icon, color }} />
          <span className="font-medium">{name || 'Önizleme'}</span>
        </div>
      </form>
    </Modal>
  );
}

export default function Settings() {
  const store = useStore();
  const { data } = store;
  const { notify, openTour } = useUi();
  const fileRef = useRef<HTMLInputElement>(null);
  const [budget, setBudget] = useState(kurusToInput(data.settings.defaultBudgetKurus));
  const [budgetError, setBudgetError] = useState<string>();
  const [catModal, setCatModal] = useState<Category | 'new' | null>(null);
  const [confirm, setConfirm] = useState<'clear' | 'demo' | null>(null);

  const saveBudget = (e: FormEvent) => {
    e.preventDefault();
    const k = budget.trim() === '' ? 0 : parseToKurus(budget);
    if (!Number.isFinite(k) || k < 0) return setBudgetError('Geçerli bir tutar girin.');
    setBudgetError(undefined);
    store.setDefaultBudget(k);
    notify(`Varsayılan aylık bütçe ${formatKurus(k)} olarak kaydedildi.`);
  };

  const download = () => {
    const blob = new Blob([store.exportJson()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `butce-takip-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    notify('Yedek dosyası indirildi.');
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      store.importJson(await file.text());
      notify('Veriler içe aktarıldı.');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Dosya okunamadı.', { kind: 'error' });
    }
  };

  const removeCategory = (c: Category) => {
    const err = store.deleteCategory(c.id);
    if (err) notify(err, { kind: 'error' });
    else notify(`${c.name} kategorisi silindi.`);
  };

  const list = (type: TxType, title: string) => (
    <div>
      <h3 className="mb-2 text-xs font-semibold text-muted">{title}</h3>
      <ul>
        {data.categories.filter((c) => c.type === type).map((c) => (
          <li key={c.id} className="flex h-12 items-center gap-3 border-b border-line last:border-0">
            <CategoryBadge category={c} />
            <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
            <IconButton icon={Pencil} label={`${c.name} kategorisini düzenle`} onClick={() => setCatModal(c)} className="h-8 w-8" />
            <IconButton icon={Trash2} label={`${c.name} kategorisini sil`} onClick={() => removeCategory(c)} className="h-8 w-8" />
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="grid grid-cols-12 gap-4">
      <div className="col-span-12 flex flex-col gap-4 lg:col-span-5">
        <Card aria-labelledby="set-theme">
          <CardHeader id="set-theme" title="Görünüm" />
          <Segmented
            label="Tema"
            value={data.settings.theme}
            onChange={store.setTheme}
            options={[{ value: 'light', label: 'Açık' }, { value: 'dark', label: 'Koyu' }]}
          />
        </Card>

        <Card aria-labelledby="set-budget">
          <CardHeader id="set-budget" title="Aylık Varsayılan Bütçe" />
          <p className="mb-4 text-muted">Bir ay için kategori limiti belirlenmemişse bu tutar kullanılır.</p>
          <form onSubmit={saveBudget} noValidate className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <Field label="Tutar (₺)" htmlFor="set-budget-input" error={budgetError}>
                <input id="set-budget-input" inputMode="decimal" className="field-ctl tnum" value={budget} onChange={(e) => setBudget(e.target.value)} aria-invalid={Boolean(budgetError)} aria-describedby={budgetError ? 'set-budget-input-error' : undefined} />
              </Field>
            </div>
            <Button variant="primary" type="submit" className="mt-[26px]">Kaydet</Button>
          </form>
        </Card>

        <Card aria-labelledby="set-data">
          <CardHeader id="set-data" title="Veri" />
          <div className="flex flex-col gap-2">
            <Button icon={Download} onClick={download} className="justify-start">JSON olarak dışa aktar</Button>
            <Button icon={Upload} onClick={() => fileRef.current?.click()} className="justify-start">JSON içe aktar</Button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
            <Button icon={Info} onClick={openTour} className="justify-start">Tanıtım turunu göster</Button>
            <Button icon={Database} onClick={() => setConfirm('demo')} className="justify-start">Demo veriyi yükle</Button>
            <Button variant="danger" icon={Trash2} onClick={() => setConfirm('clear')} className="justify-start">Tüm veriyi sil</Button>
          </div>
        </Card>
      </div>

      <div className="col-span-12 lg:col-span-7">
        <Card aria-labelledby="set-cats" className="h-full">
          <CardHeader id="set-cats" title="Kategoriler" action={<Button icon={Plus} onClick={() => setCatModal('new')} className="h-8 px-3 text-xs">Kategori ekle</Button>} />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {list('expense', 'Gider kategorileri')}
            {list('income', 'Gelir kategorileri')}
          </div>
        </Card>
      </div>

      {catModal && <CategoryModal category={catModal === 'new' ? undefined : catModal} onClose={() => setCatModal(null)} />}
      {confirm === 'clear' && (
        <ConfirmDialog
          title="Tüm veriyi sil"
          message="Tüm işlemler, bütçeler, hedefler ve ödemeler kalıcı olarak silinecek. Bu işlem geri alınamaz. Önce yedek almanızı öneririz."
          confirmLabel="Her şeyi sil"
          onCancel={() => setConfirm(null)}
          onConfirm={() => { store.clearAll(); setConfirm(null); notify('Tüm veriler silindi.'); }}
        />
      )}
      {confirm === 'demo' && (
        <ConfirmDialog
          title="Demo veriyi yükle"
          message="Mevcut verilerin yerine örnek veriler yüklenecek. Önce yedek almanızı öneririz."
          confirmLabel="Demo veriyi yükle"
          danger={false}
          onCancel={() => setConfirm(null)}
          onConfirm={() => { store.loadDemo(); setConfirm(null); notify('Demo veri yüklendi.'); }}
        />
      )}
    </div>
  );
}
