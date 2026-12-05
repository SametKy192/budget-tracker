import {
  Award, Banknote, Baby, Briefcase, Bus, Car, Clapperboard, Coffee, Dumbbell, Ellipsis, GraduationCap, Gift, HeartPulse, House,
  Music, PawPrint, Plane, Shirt, ShoppingCart, Smartphone, TrendingUp, Utensils, Wrench, Zap, type LucideIcon,
} from 'lucide-react';

export const ICONS: Record<string, LucideIcon> = {
  House, ShoppingCart, Zap, Utensils, Bus, Clapperboard, HeartPulse, GraduationCap, Shirt, Ellipsis,
  Briefcase, Banknote, Award, TrendingUp, Car, Coffee, Gift, Plane, Smartphone, Dumbbell, PawPrint, Baby, Wrench, Music,
};

export const ICON_NAMES = Object.keys(ICONS);
export const iconFor = (name: string): LucideIcon => ICONS[name] ?? Ellipsis;
