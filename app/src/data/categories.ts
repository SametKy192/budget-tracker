import type { Category } from './types.ts';

/** Fixed colours so a category looks the same on every page and in both themes. */
export const CATEGORY_COLORS = [
  '#0f766e', '#2563eb', '#7c3aed', '#c2410c', '#be185d', '#ca8a04', '#0891b2', '#4d7c0f', '#dc2626', '#64748b',
];

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'kira', name: 'Kira', type: 'expense', icon: 'House', color: '#2563eb' },
  { id: 'market', name: 'Market', type: 'expense', icon: 'ShoppingCart', color: '#c2410c' },
  { id: 'faturalar', name: 'Faturalar', type: 'expense', icon: 'Zap', color: '#ca8a04' },
  { id: 'yeme-icme', name: 'Yeme-İçme', type: 'expense', icon: 'Utensils', color: '#be185d' },
  { id: 'ulasim', name: 'Ulaşım', type: 'expense', icon: 'Bus', color: '#0891b2' },
  { id: 'eglence', name: 'Eğlence', type: 'expense', icon: 'Clapperboard', color: '#7c3aed' },
  { id: 'saglik', name: 'Sağlık', type: 'expense', icon: 'HeartPulse', color: '#dc2626' },
  { id: 'egitim', name: 'Eğitim', type: 'expense', icon: 'GraduationCap', color: '#4d7c0f' },
  { id: 'giyim', name: 'Giyim', type: 'expense', icon: 'Shirt', color: '#0f766e' },
  { id: 'diger-gider', name: 'Diğer', type: 'expense', icon: 'Ellipsis', color: '#64748b' },
  { id: 'maas', name: 'Maaş', type: 'income', icon: 'Briefcase', color: '#15803d' },
  { id: 'ek-gelir', name: 'Ek Gelir', type: 'income', icon: 'Banknote', color: '#0f766e' },
  { id: 'burs', name: 'Burs', type: 'income', icon: 'Award', color: '#2563eb' },
  { id: 'yatirim', name: 'Yatırım Getirisi', type: 'income', icon: 'TrendingUp', color: '#7c3aed' },
  { id: 'diger-gelir', name: 'Diğer', type: 'income', icon: 'Ellipsis', color: '#64748b' },
];
