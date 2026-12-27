import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Coins,
  Loader2,
  PiggyBank,
  Plus,
  Repeat,
  Tag as TagIcon,
  Target,
  Wallet,
} from 'lucide-react';
import {
  AppShell,
  type FabActionConfig,
  type NavTab,
} from './components/AppShell';
import { TransactionModal } from './components/TransactionModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PreferencesProvider, usePreferences } from './context/PreferencesContext';
import {
  api,
  type Account,
  type AppSection,
  type Category,
  type HouseholdMember,
  type PinnableSection,
  type Tag,
  type Transaction,
} from './lib/api';
import { buildPath, parseRoute } from './lib/navigation';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';
import MorePage from './pages/MorePage';

const DEFAULT_FAB_ACTION: FabActionConfig = {
  contextKey: 'default',
  label: 'Nuevo movimiento',
  colorClass: 'bg-blue-600 shadow-blue-600/30 hover:bg-blue-700',
  icon: Plus,
  isDefault: true,
};

const CONTEXTUAL_FAB_ACTIONS: Partial<Record<PinnableSection, FabActionConfig>> = {
  accounts: {
    contextKey: 'accounts',
    label: 'Nueva cuenta',
    colorClass: 'bg-indigo-600 shadow-indigo-600/30 hover:bg-indigo-700',
    icon: Wallet,
  },
  budgets: {
    contextKey: 'budgets',
    label: 'Nuevo presupuesto',
    colorClass: 'bg-amber-500 shadow-amber-500/30 hover:bg-amber-600',
    icon: Target,
  },
  'savings-goals': {
    contextKey: 'savings-goals',
    label: 'Nuevo objetivo',
    colorClass: 'bg-emerald-600 shadow-emerald-600/30 hover:bg-emerald-700',
    icon: PiggyBank,
  },
  recurring: {
    contextKey: 'recurring',
    label: 'Nuevo recurrente',
    colorClass: 'bg-violet-600 shadow-violet-600/30 hover:bg-violet-700',
    icon: Repeat,
  },
  categories: {
    contextKey: 'categories',
    label: 'Nueva categoría',
    colorClass: 'bg-sky-600 shadow-sky-600/30 hover:bg-sky-700',
    icon: TagIcon,
  },
  rates: {
    contextKey: 'rates',
    label: 'Nueva cotización',
    colorClass: 'bg-cyan-600 shadow-cyan-600/30 hover:bg-cyan-700',
    icon: Coins,
  },
};

function AuthenticatedApp() {
  const { household } = useAuth();
  const { privacyMode, pinnedBottomNavSections } = usePreferences();
  void privacyMode;

  const [activeSection, setActiveSection] = useState<AppSection>(() =>
    parseRoute(window.location.pathname),
  );
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const [fabCreateSignal, setFabCreateSignal] = useState<{
    section: PinnableSection | null;
    seq: number;
  }>({ section: null, seq: 0 });

  useEffect(() => {
    const onPopState = () => {
      setActiveSection(parseRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const triggerRefresh = useCallback(() => {
    setRefreshing(true);
    setRefreshKey((k) => k + 1);
    window.setTimeout(() => setRefreshing(false), 450);
  }, []);

  const handleNavigateSection = useCallback((section: AppSection) => {
    const nextPath = buildPath(section);
    if (nextPath !== window.location.pathname) {
      window.history.pushState(null, '', nextPath);
    }
    setActiveSection(section);
  }, []);

  const handleNavTabClick = useCallback(
    (tabId: NavTab) => {
      handleNavigateSection(tabId);
      triggerRefresh();
    },
    [handleNavigateSection, triggerRefresh],
  );

  const handleMoreSectionChange = useCallback(
    (section: PinnableSection | null) => {
      handleNavigateSection(section ?? 'more');
    },
    [handleNavigateSection],
  );

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [members, setMembers] = useState<HouseholdMember[]>([]);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const loadMetadata = useCallback(async () => {
    try {
      const [accList, catList, tagList, householdData] = await Promise.all([
        api.listAccounts({ includeInactive: true }),
        api.listCategories({ includeInactive: true }),
        api.listTags().catch(() => [] as Tag[]),
        api.getHousehold().catch(() => null),
      ]);
      setAccounts(accList);
      setCategories(catList);
      setTags(tagList);
      if (householdData) {
        setMembers(householdData.members);
      }
    } catch {
      // Pages surface their own fetch errors cleanly
    }
  }, []);

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata, refreshKey]);

  const openNewTransaction = useCallback(() => {
    setEditingTx(null);
    setTxModalOpen(true);
  }, []);

  const openEditTransaction = useCallback((tx: Transaction) => {
    setEditingTx(tx);
    setTxModalOpen(true);
  }, []);

  const fabAction = useMemo<FabActionConfig>(() => {
    if (activeSection !== 'dashboard' && activeSection !== 'more') {
      return CONTEXTUAL_FAB_ACTIONS[activeSection] ?? DEFAULT_FAB_ACTION;
    }
    return DEFAULT_FAB_ACTION;
  }, [activeSection]);

  const handleFabClick = useCallback(() => {
    if (
      activeSection !== 'dashboard' &&
      activeSection !== 'more' &&
      CONTEXTUAL_FAB_ACTIONS[activeSection]
    ) {
      setFabCreateSignal((prev) => ({
        section: activeSection,
        seq: prev.seq + 1,
      }));
      return;
    }
    openNewTransaction();
  }, [activeSection, openNewTransaction]);

  const isPinnedActiveSection =
    activeSection !== 'dashboard' &&
    activeSection !== 'more' &&
    pinnedBottomNavSections.includes(activeSection);

  return (
    <AppShell
      activeSection={activeSection}
      onSelectNav={handleNavTabClick}
      onRefresh={triggerRefresh}
      fabAction={fabAction}
      onFabClick={handleFabClick}
      refreshing={refreshing}
    >
      {activeSection === 'dashboard' ? (
        <DashboardPage
          refreshKey={refreshKey}
          onNavigate={handleNavigateSection}
          onQuickAdd={openNewTransaction}
        />
      ) : (
        <MorePage
          section={activeSection === 'more' ? null : activeSection}
          onSectionChange={handleMoreSectionChange}
          accounts={accounts}
          categories={categories}
          tags={tags}
          members={members}
          baseCurrencyCode={household?.baseCurrencyCode ?? 'UYU'}
          refreshKey={refreshKey}
          onChanged={triggerRefresh}
          onEditTransaction={openEditTransaction}
          createTriggerSection={fabCreateSignal.section}
          createTriggerSeq={fabCreateSignal.seq}
          hideBackHeader={isPinnedActiveSection}
        />
      )}

      <TransactionModal
        open={txModalOpen}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSaved={triggerRefresh}
        accounts={accounts}
        categories={categories}
        tags={tags}
        onTagCreated={(tag) =>
          setTags((prev) =>
            [...prev.filter((t) => t.id !== tag.id), tag].sort((a, b) =>
              a.name.localeCompare(b.name),
            ),
          )
        }
        baseCurrencyCode={household?.baseCurrencyCode ?? 'UYU'}
        initialTransaction={editingTx}
      />
    </AppShell>
  );
}

function AppGate() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-gray-50 dark:bg-gray-900">
        <Loader2
          className="h-8 w-8 animate-spin text-blue-600"
          aria-label="Cargando"
        />
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return <AuthenticatedApp />;
}

export default function App() {
  return (
    <PreferencesProvider>
      <AuthProvider>
        <AppGate />
      </AuthProvider>
    </PreferencesProvider>
  );
}
