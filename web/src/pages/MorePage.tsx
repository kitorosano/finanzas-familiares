import { useMemo } from 'react';
import { ArrowLeft, Tag as TagIcon } from 'lucide-react';
import { AppearanceSection } from '../components/appearance/AppearanceSection';
import { AuditSection } from '../components/audit/AuditSection';
import { AvailableBalanceSection } from '../components/available-balance/AvailableBalanceSection';
import { BudgetsSection } from '../components/budgets/BudgetsSection';
import { CategoriesSection } from '../components/categories/CategoriesSection';
import { CreditCardsSection } from '../components/credit-cards/CreditCardsSection';
import { HouseholdSection } from '../components/household/HouseholdSection';
import { NotificationsSection } from '../components/notifications/NotificationsSection';
import { ExchangeRatesSection } from '../components/rates/ExchangeRatesSection';
import { RecurringSection } from '../components/recurring/RecurringSection';
import { SavingsGoalsSection } from '../components/savings-goals/SavingsGoalsSection';
import { UserSection } from '../components/user/UserSection';
import { usePreferences } from '../context/PreferencesContext';
import { cn } from '../lib/format';
import { SECTION_ORDER, SECTION_REGISTRY } from '../lib/navigation';
import type {
  Account,
  Category,
  CurrencyCode,
  HouseholdMember,
  PinnableSection,
  Tag,
  Transaction,
} from '../types/models';
import AccountsPage from './AccountsPage';
import HistoricsPage from './HistoricsPage';
import TransactionsPage from './TransactionsPage';

export interface MorePageProps {
  section: PinnableSection | null;
  onSectionChange: (section: PinnableSection | null) => void;
  accounts: Account[];
  categories: Category[];
  tags: Tag[];
  members: HouseholdMember[];
  baseCurrencyCode: CurrencyCode;
  refreshKey: number;
  onChanged: () => void;
  onEditTransaction: (tx: Transaction) => void;
  createTriggerSection?: PinnableSection | null;
  createTriggerSeq?: number;
  hideBackHeader?: boolean;
}

export default function MorePage({
  section,
  onSectionChange,
  accounts,
  categories,
  tags,
  members,
  baseCurrencyCode,
  refreshKey,
  onChanged,
  onEditTransaction,
  createTriggerSection = null,
  createTriggerSeq = 0,
  hideBackHeader = false,
}: MorePageProps) {
  const { pinnedBottomNavSections } = usePreferences();

  const hubItems = useMemo(
    () =>
      SECTION_ORDER.filter((id) => !pinnedBottomNavSections.includes(id)).map(
        (id) => SECTION_REGISTRY[id],
      ),
    [pinnedBottomNavSections],
  );

  if (section === null) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {hubItems.map((item) => {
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

  const currentMeta = SECTION_REGISTRY[section];
  const CurrentIcon = currentMeta?.icon ?? TagIcon;
  const triggerFor = (target: PinnableSection) =>
    createTriggerSection === target ? createTriggerSeq : 0;

  return (
    <div className="space-y-4">
      {!hideBackHeader && (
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
      )}

      {section === 'historics' && (
        <HistoricsPage
          refreshKey={refreshKey}
          onManageRates={() => onSectionChange('rates')}
        />
      )}
      {section === 'transactions' && (
        <TransactionsPage
          refreshKey={refreshKey}
          onEdit={onEditTransaction}
          onChanged={onChanged}
        />
      )}
      {section === 'accounts' && (
        <AccountsPage
          refreshKey={refreshKey}
          members={members}
          onChanged={onChanged}
          createTrigger={triggerFor('accounts')}
        />
      )}
      {section === 'available-balance' && (
        <AvailableBalanceSection
          refreshKey={refreshKey}
          onNavigateSection={(target) => onSectionChange(target)}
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
          createTrigger={triggerFor('budgets')}
        />
      )}
      {section === 'savings-goals' && (
        <SavingsGoalsSection
          accounts={accounts}
          baseCurrencyCode={baseCurrencyCode}
          refreshKey={refreshKey}
          onChanged={onChanged}
          createTrigger={triggerFor('savings-goals')}
        />
      )}
      {section === 'recurring' && (
        <RecurringSection
          accounts={accounts}
          categories={categories}
          refreshKey={refreshKey}
          onChanged={onChanged}
          createTrigger={triggerFor('recurring')}
        />
      )}
      {section === 'categories' && (
        <CategoriesSection
          tags={tags}
          refreshKey={refreshKey}
          onChanged={onChanged}
          createTrigger={triggerFor('categories')}
        />
      )}
      {section === 'rates' && (
        <ExchangeRatesSection
          refreshKey={refreshKey}
          onChanged={onChanged}
          createTrigger={triggerFor('rates')}
        />
      )}
      {section === 'notifications' && (
        <NotificationsSection refreshKey={refreshKey} onChanged={onChanged} />
      )}
      {section === 'audit' && <AuditSection refreshKey={refreshKey} />}
      {section === 'household' && (
        <HouseholdSection refreshKey={refreshKey} onChanged={onChanged} />
      )}
      {section === 'appearance' && <AppearanceSection />}
      {section === 'user' && <UserSection onChanged={onChanged} />}
    </div>
  );
}
