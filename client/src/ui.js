import { useEffect, useRef } from 'react';
import { iconNameFor } from './i18n.js';
import {
  ShoppingCart, House, Bus, Zap, Utensils, HeartPulse, Clapperboard, Shirt, Briefcase, Banknote, Gift, Tag,
} from 'lucide-react';

export const CATEGORY_ICONS = { ShoppingCart, House, Bus, Zap, Utensils, HeartPulse, Clapperboard, Shirt, Briefcase, Banknote, Gift, Tag };

const BY_ICON = {
  ShoppingCart: '#F59E0B', House: '#6366F1', Bus: '#06B6D4', Zap: '#EAB308', Utensils: '#F97316', HeartPulse: '#EF4444',
  Clapperboard: '#A855F7', Shirt: '#EC4899', Briefcase: '#10B981', Banknote: '#14B8A6', Gift: '#F43F5E',
};
const CUSTOM = ['#6366F1', '#F59E0B', '#10B981', '#EC4899', '#06B6D4', '#F97316', '#8B5CF6', '#EF4444'];

// Known categories keep a fixed colour; custom ones get a stable colour from their name.
export function colorFor(name) {
  const known = BY_ICON[iconNameFor(name)];
  if (known) return known;
  let h = 0;
  for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CUSTOM[h % CUSTOM.length];
}

export const pad = (n) => String(n).padStart(2, '0');

export const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const shiftMonth = (m, delta) => {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(y, mo - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};

export const daysInMonth = (m) => {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y, mo, 0).getDate();
};

export const stored = (k, fallback) => {
  try {
    return localStorage.getItem(k) || fallback;
  } catch {
    return fallback;
  }
};

export const store = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* storage unavailable */
  }
};

// Accepts "1250.5", "1250,5" and "1.250,50".
export function parseAmount(text) {
  const s = String(text).trim().replace(/\s/g, '');
  if (!s) return NaN;
  const normalized = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
  return Number(normalized);
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Esc to close, Tab trap, initial focus and focus restore for dialogs/drawers.
export function useDialog(onClose) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement;
    const node = ref.current;
    const target = node?.querySelector('[data-autofocus]') ?? node?.querySelector(FOCUSABLE);
    target?.focus();

    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeRef.current();
      } else if (e.key === 'Tab' && node) {
        const items = [...node.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (opener instanceof HTMLElement && document.contains(opener)) opener.focus();
    };
  }, []);

  return ref;
}

export function sampleCsv(month, lang) {
  const rows = [
    [1, 'income', 'Maaş', 32000, ''],
    [2, 'expense', 'Kira', 12000, ''],
    [3, 'expense', 'Market', 1850, lang === 'tr' ? 'Haftalık alışveriş' : 'Weekly shopping'],
    [5, 'expense', 'Faturalar', 1400, lang === 'tr' ? 'Elektrik + internet' : 'Electricity + internet'],
    [6, 'expense', 'Ulaşım', 450, ''],
    [8, 'expense', 'Yeme-İçme', 780, lang === 'tr' ? 'Arkadaşlarla yemek' : 'Dinner with friends'],
    [10, 'expense', 'Eğlence', 350, lang === 'tr' ? 'Sinema' : 'Cinema'],
    [12, 'expense', 'Market', 1320, ''],
    [14, 'expense', 'Sağlık', 600, ''],
    [15, 'income', 'Ek gelir', 4500, 'Freelance'],
    [17, 'expense', 'Giyim', 1250, ''],
  ];
  return ['date,type,category,amount,note']
    .concat(rows.map(([d, type, cat, amount, note]) => `${month}-${pad(d)},${type},${cat},${amount},${note}`))
    .join('\n');
}
