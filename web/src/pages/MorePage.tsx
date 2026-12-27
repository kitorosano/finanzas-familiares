import type { ComponentType } from 'react';
import {
  ArrowLeft,
  Calculator,
  Coins,
  CreditCard,
  PiggyBank,
  RefreshCw,
  Repeat,
  Settings,
  ShieldCheck,
  Tag as TagIcon,
  Target,
} from 'lucide-react';
import { AuditSection } from '../components/audit/AuditSection';
import { AvailableBalanceSection } from '../components/available-balance/AvailableBalanceSection';
import { BudgetsSection } from '../components/budgets/BudgetsSection';
import { CategoriesSection } from '../components/categories/CategoriesSection';
import { CreditCardsSection } from '../components/credit-cards/CreditCardsSection';
import { HouseholdSection } from '../components/household/HouseholdSection';
import { ExchangeRatesSection } from '../components/rates/ExchangeRatesSection';
import { RecurringSection } from '../components/recurring/RecurringSection';
import { SavingsGoalsSection } from '../components/savings-goals/SavingsGoalsSection';
import { IconButton } from '../components/ui/IconButton';
import { cn } from '../lib/format';
import type {
  Account,
  Category,
  CurrencyCode,
  HouseholdMember,
  MoreSection,
  Tag,
} from '../types/models';

export interface MorePageProps {
  section: MoreSection | null;
  onSectionChange: (section: MoreSection | null) => void;
  accounts: Account[];
  categories: Category[];
  tags: Tag[];
  members: HouseholdMember[];
  baseCurrencyCode: CurrencyCode;
  refreshKey: number;
  refreshing?: boolean;
  onChanged: () => void;
}

interface HubItem {
  id: MoreSection;
  title: string;
  subtitle: string;
  icon: ComponentType<{ className?: string }>;
  badgeClass: string;
}

const HUB_ITEMS: HubItem[] = [
  {
    id: 'available-balance',
    title: 'Disponible real',
    subtitle: 'Dinero libre y simulador',
    icon: Calculator,
    badgeClass:
      'bg-teal-50 text-teal-600 dark:bg-teal-900/30 dark:text-teal-400',
  },
  {
    id: 'credit-cards',
    title: 'Tarjetas',
    subtitle: 'Estados y pagos',
    icon: CreditCard,
    badgeClass:
      'bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400',
  },
  {
    id: 'budgets',
    title: 'Presupuestos',
    subtitle: 'Límites por categoría',
    icon: Target,
    badgeClass:
      'bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400',
  },
  {
    id: 'savings-goals',
    title: 'Objetivos',
    subtitle: 'Metas y aportes',
    icon: PiggyBank,
    badgeClass:
      'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400',
  },
  {
    id: 'recurring',
    title: 'Recurrentes',
    subtitle: 'Gastos e ingresos fijos',
    icon: Repeat,
    badgeClass:
      'bg-violet-50 text-violet-600 dark:bg-violet-900/30 dark:text-violet-400',
  },
  {
    id: 'categories',
    title: 'Categorías',
    subtitle: 'Ingresos, gastos y etiquetas',
    icon: TagIcon,
    badgeClass:
      'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
  },
  {
    id: 'rates',
    title: 'Cotizaciones',
    subtitle: 'Tipos de cambio',
    icon: Coins,
    badgeClass:
      'bg-cyan-50 text-cyan-600 dark:bg-cyan-900/30 dark:text-cyan-400',
  },
  {
    id: 'audit',
    title: 'Auditoría',
    subtitle: 'Historial de cambios',
    icon: ShieldCheck,
    badgeClass:
      'bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300',
  },
  {
    id: 'household',
    title: 'Hogar',
    subtitle: 'Miembros, alertas y clave',
    icon: Settings,
    badgeClass:
      'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400',
  },
];

export default function MorePage({
  section,
  onSectionChange,
  accounts,
  categories,
  tags,
  members,
  baseCurrencyCode,
  refreshKey,
  refreshing = false,
  onChanged,
}: MorePageProps) {
  if (section === null) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-base font-semibold text-gray-900 dark:text-white">
            Más opciones
          </h1>
          <IconButton
            label="Actualizar datos"
            variant="outline"
            size="md"
            onClick={onChanged}
          >
            <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
          </IconButton>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {HUB_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSectionChange(item.id)}
                className="flex flex-col items-start gap-3 rounded-2xl border border-gray-200 bg-white p-4 text-left shadow-sm transition-all hover:border-blue-300 hover:shadow-md active:scale-[0.99] dark:border-gray-700 dark:bg-gray-800 dark:hover:border-blue-600"
              >
                <span
                  className={cn(
                    'inline-flex h-10 w-10 items-center justify-center rounded-xl',
                    item.badgeClass,
                  )}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                    {item.title}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-gray-500 dark:text-gray-400">
                    {item.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const currentMeta = HUB_ITEMS.find((i) => i.id === section);
  const CurrentIcon = currentMeta?.icon ?? TagIcon;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => onSectionChange(null)}
          aria-label="Volver a Más"
          title="Volver a Más"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-600 shadow-sm hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
              currentMeta?.badgeClass,
            )}
          >
            <CurrentIcon className="h-4 w-4" />
          </span>
          <h1 className="truncate text-base font-semibold text-gray-900 dark:text-white">
            {currentMeta?.title ?? section}
          </h1>
        </div>
      </div>

      {section === 'available-balance' && (
        <AvailableBalanceSection
          refreshKey={refreshKey}
          onNavigateSection={onSectionChange}
        />
      )}
      {section === 'credit-cards' && (
        <CreditCardsSection
          accounts={accounts}
          members={members}
          baseCurrencyCode={baseCurrencyCode}
          refreshKey={refreshKey}
          onChanged={onChanged}
        />
      )}
      {section === 'budgets' && (
        <BudgetsSection
          categories={categories}
          baseCurrencyCode={baseCurrencyCode}
          refreshKey={refreshKey}
          onChanged={onChanged}
        />
      )}
      {section === 'savings-goals' && (
        <SavingsGoalsSection
          accounts={accounts}
          baseCurrencyCode={baseCurrencyCode}
          refreshKey={refreshKey}
          onChanged={onChanged}
        />
      )}
      {section === 'recurring' && (
        <RecurringSection
          accounts={accounts}
          categories={categories}
          refreshKey={refreshKey}
          onChanged={onChanged}
        />
      )}
      {section === 'categories' && (
        <CategoriesSection
          tags={tags}
          refreshKey={refreshKey}
          onChanged={onChanged}
        />
      )}
      {section === 'rates' && (
        <ExchangeRatesSection refreshKey={refreshKey} onChanged={onChanged} />
      )}
      {section === 'audit' && <AuditSection refreshKey={refreshKey} />}
      {section === 'household' && (
        <HouseholdSection refreshKey={refreshKey} onChanged={onChanged} />
      )}
    </div>
  );
}
