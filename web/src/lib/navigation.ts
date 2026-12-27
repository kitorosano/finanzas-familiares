import type { MoreSection, NavTab } from '../types/models';

const TAB_PATHS: Record<NavTab, string> = {
  dashboard: '/',
  transactions: '/movimientos',
  accounts: '/cuentas',
  more: '/mas',
};

const MORE_SECTION_SLUGS: Record<MoreSection, string> = {
  'available-balance': 'disponible',
  'credit-cards': 'tarjetas',
  budgets: 'presupuestos',
  'savings-goals': 'objetivos',
  recurring: 'recurrentes',
  categories: 'categorias',
  rates: 'cotizaciones',
  audit: 'auditoria',
  household: 'hogar',
};

const SLUG_TO_MORE_SECTION: Record<string, MoreSection> = Object.fromEntries(
  Object.entries(MORE_SECTION_SLUGS).map(([section, slug]) => [
    slug,
    section as MoreSection,
  ]),
) as Record<string, MoreSection>;

export interface ParsedRoute {
  tab: NavTab;
  section: MoreSection | null;
}

export function parseRoute(pathname: string): ParsedRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';

  if (clean === '/' || clean === '/inicio') {
    return { tab: 'dashboard', section: null };
  }
  if (clean === '/movimientos') {
    return { tab: 'transactions', section: null };
  }
  if (clean === '/cuentas') {
    return { tab: 'accounts', section: null };
  }
  if (clean === '/mas') {
    return { tab: 'more', section: null };
  }
  if (clean.startsWith('/mas/')) {
    const slug = clean.slice('/mas/'.length).split('/')[0];
    return { tab: 'more', section: SLUG_TO_MORE_SECTION[slug] ?? null };
  }

  return { tab: 'dashboard', section: null };
}

export function buildPath(
  tab: NavTab,
  section?: MoreSection | null,
): string {
  if (tab === 'more' && section) {
    return `/mas/${MORE_SECTION_SLUGS[section]}`;
  }
  return TAB_PATHS[tab];
}
