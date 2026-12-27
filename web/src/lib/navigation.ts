import type { ComponentType } from 'react';
import {
  ArrowLeftRight,
  Bell,
  Calculator,
  Coins,
  CreditCard,
  Palette,
  PiggyBank,
  Repeat,
  Settings,
  ShieldCheck,
  Tag,
  Target,
  TrendingUp,
  User,
  Wallet,
} from 'lucide-react';
import type { AppSection, PinnableSection } from '../types/models';

export interface SectionMeta {
  id: PinnableSection;
  title: string;
  shortLabel: string;
  subtitle: string;
  icon: ComponentType<{ className?: string }>;
  badgeClass: string;
  path: string;
}

export const SECTION_ORDER: PinnableSection[] = [
  'historics',
  'available-balance',
  'accounts',
  'credit-cards',
  'transactions',
  'categories',
  'budgets',
  'savings-goals',
  'recurring',
  'rates',
  'notifications',
  'audit',
  'household',
  'appearance',
  'user',
];

export const SECTION_REGISTRY: Record<PinnableSection, SectionMeta> = {
  historics: {
    id: 'historics',
    title: 'Históricos',
    shortLabel: 'Históricos',
    subtitle: 'Evolución y comparativas',
    icon: TrendingUp,
    badgeClass:
      'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400',
    path: '/historicos',
  },
  transactions: {
    id: 'transactions',
    title: 'Movimientos',
    shortLabel: 'Movs.',
    subtitle: 'Ingresos, gastos y transferencias',
    icon: ArrowLeftRight,
    badgeClass:
      'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
    path: '/movimientos',
  },
  accounts: {
    id: 'accounts',
    title: 'Cuentas',
    shortLabel: 'Cuentas',
    subtitle: 'Saldos y tarjetas',
    icon: Wallet,
    badgeClass:
      'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400',
    path: '/cuentas',
  },
  'available-balance': {
    id: 'available-balance',
    title: 'Liquidez',
    shortLabel: 'Liquidez',
    subtitle: 'Disponible real y simulador',
    icon: Calculator,
    badgeClass:
      'bg-teal-50 text-teal-600 dark:bg-teal-900/30 dark:text-teal-400',
    path: '/liquidez',
  },
  'credit-cards': {
    id: 'credit-cards',
    title: 'Tarjetas',
    shortLabel: 'Tarjetas',
    subtitle: 'Estados y pagos',
    icon: CreditCard,
    badgeClass:
      'bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400',
    path: '/mas/tarjetas',
  },
  budgets: {
    id: 'budgets',
    title: 'Presupuestos',
    shortLabel: 'Presup.',
    subtitle: 'Límites por categoría',
    icon: Target,
    badgeClass:
      'bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400',
    path: '/mas/presupuestos',
  },
  'savings-goals': {
    id: 'savings-goals',
    title: 'Objetivos',
    shortLabel: 'Objetivos',
    subtitle: 'Metas y aportes',
    icon: PiggyBank,
    badgeClass:
      'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400',
    path: '/mas/objetivos',
  },
  recurring: {
    id: 'recurring',
    title: 'Recurrentes',
    shortLabel: 'Recurr.',
    subtitle: 'Gastos e ingresos fijos',
    icon: Repeat,
    badgeClass:
      'bg-violet-50 text-violet-600 dark:bg-violet-900/30 dark:text-violet-400',
    path: '/mas/recurrentes',
  },
  categories: {
    id: 'categories',
    title: 'Categorías',
    shortLabel: 'Categ.',
    subtitle: 'Ingresos, gastos y etiquetas',
    icon: Tag,
    badgeClass:
      'bg-sky-50 text-sky-600 dark:bg-sky-900/30 dark:text-sky-400',
    path: '/mas/categorias',
  },
  rates: {
    id: 'rates',
    title: 'Cotizaciones',
    shortLabel: 'Cotiz.',
    subtitle: 'Tipos de cambio',
    icon: Coins,
    badgeClass:
      'bg-cyan-50 text-cyan-600 dark:bg-cyan-900/30 dark:text-cyan-400',
    path: '/mas/cotizaciones',
  },
  notifications: {
    id: 'notifications',
    title: 'Notificaciones',
    shortLabel: 'Notif.',
    subtitle: 'Umbrales y avisos de alertas',
    icon: Bell,
    badgeClass:
      'bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400',
    path: '/mas/notificaciones',
  },
  audit: {
    id: 'audit',
    title: 'Auditoría',
    shortLabel: 'Auditoría',
    subtitle: 'Historial de cambios',
    icon: ShieldCheck,
    badgeClass:
      'bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300',
    path: '/mas/auditoria',
  },
  household: {
    id: 'household',
    title: 'Hogar',
    shortLabel: 'Hogar',
    subtitle: 'Miembros y configuración base',
    icon: Settings,
    badgeClass:
      'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400',
    path: '/mas/hogar',
  },
  appearance: {
    id: 'appearance',
    title: 'Apariencia',
    shortLabel: 'Tema',
    subtitle: 'Tema y barra inferior',
    icon: Palette,
    badgeClass:
      'bg-fuchsia-50 text-fuchsia-600 dark:bg-fuchsia-900/30 dark:text-fuchsia-400',
    path: '/mas/apariencia',
  },
  user: {
    id: 'user',
    title: 'Usuario',
    shortLabel: 'Usuario',
    subtitle: 'Perfil, contraseña y sesión',
    icon: User,
    badgeClass:
      'bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300',
    path: '/mas/usuario',
  },
};

export function isPinnableSection(value: string): value is PinnableSection {
  return value in SECTION_REGISTRY;
}

const SLUG_TO_SECTION: Record<string, PinnableSection> = {
  historicos: 'historics',
  movimientos: 'transactions',
  cuentas: 'accounts',
  liquidez: 'available-balance',
  disponible: 'available-balance',
  tarjetas: 'credit-cards',
  presupuestos: 'budgets',
  objetivos: 'savings-goals',
  recurrentes: 'recurring',
  categorias: 'categories',
  cotizaciones: 'rates',
  notificaciones: 'notifications',
  auditoria: 'audit',
  hogar: 'household',
  apariencia: 'appearance',
  usuario: 'user',
};

export function parseRoute(pathname: string): AppSection {
  const clean = pathname.replace(/\/+$/, '') || '/';

  if (clean === '/' || clean === '/inicio') {
    return 'dashboard';
  }
  if (clean === '/mas') {
    return 'more';
  }
  if (clean === '/historicos') {
    return 'historics';
  }
  if (clean === '/movimientos') {
    return 'transactions';
  }
  if (clean === '/cuentas') {
    return 'accounts';
  }
  if (clean === '/liquidez') {
    return 'available-balance';
  }
  if (clean.startsWith('/mas/')) {
    const slug = clean.slice('/mas/'.length).split('/')[0];
    return SLUG_TO_SECTION[slug] ?? 'more';
  }

  return 'dashboard';
}

export function buildPath(section: AppSection): string {
  if (section === 'dashboard') {
    return '/';
  }
  if (section === 'more') {
    return '/mas';
  }
  return SECTION_REGISTRY[section].path;
}
