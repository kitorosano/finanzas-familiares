import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AppShell, type NavTab } from './components/AppShell';
import { TransactionModal } from './components/TransactionModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  api,
  type Account,
  type Category,
  type MoreSection,
  type Transaction,
} from './lib/api';
import { buildPath, parseRoute } from './lib/navigation';
import AccountsPage from './pages/AccountsPage';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';
import MorePage from './pages/MorePage';
import TransactionsPage from './pages/TransactionsPage';

function AuthenticatedApp() {
  const { household } = useAuth();
  const [route, setRoute] = useState(() => parseRoute(window.location.pathname));
  const activeTab = route.tab;
  const moreSection = route.section;
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleNavigate = useCallback((tab: NavTab, section?: MoreSection) => {
    const nextSection = tab === 'more' ? (section ?? null) : null;
    const nextPath = buildPath(tab, nextSection);
    if (nextPath !== window.location.pathname) {
      window.history.pushState(null, '', nextPath);
    }
    setRoute({ tab, section: nextSection });
  }, []);

  const handleMoreSectionChange = useCallback((section: MoreSection | null) => {
    const nextPath = buildPath('more', section);
    if (nextPath !== window.location.pathname) {
      window.history.pushState(null, '', nextPath);
    }
    setRoute({ tab: 'more', section });
  }, []);

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const loadMetadata = useCallback(async () => {
    try {
      const [accList, catList] = await Promise.all([
        api.listAccounts({ includeInactive: true }),
        api.listCategories({ includeInactive: true }),
      ]);
      setAccounts(accList);
      setCategories(catList);
    } catch {
      // Pages surface their own fetch errors cleanly
    }
  }, []);

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata, refreshKey]);

  const triggerRefresh = useCallback(() => {
    setRefreshing(true);
    setRefreshKey((k) => k + 1);
    window.setTimeout(() => setRefreshing(false), 450);
  }, []);

  const openNewTransaction = useCallback(() => {
    setEditingTx(null);
    setTxModalOpen(true);
  }, []);

  const openEditTransaction = useCallback((tx: Transaction) => {
    setEditingTx(tx);
    setTxModalOpen(true);
  }, []);

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={(tab) => handleNavigate(tab)}
      onRefresh={triggerRefresh}
      onAddTransaction={openNewTransaction}
      refreshing={refreshing}
    >
      {activeTab === 'dashboard' && (
        <DashboardPage
          refreshKey={refreshKey}
          onNavigate={handleNavigate}
          onQuickAdd={openNewTransaction}
        />
      )}
      {activeTab === 'transactions' && (
        <TransactionsPage
          refreshKey={refreshKey}
          onEdit={openEditTransaction}
          onChanged={triggerRefresh}
        />
      )}
      {activeTab === 'accounts' && (
        <AccountsPage refreshKey={refreshKey} onChanged={triggerRefresh} />
      )}
      {activeTab === 'more' && (
        <MorePage
          section={moreSection}
          onSectionChange={handleMoreSectionChange}
          accounts={accounts}
          categories={categories}
          baseCurrencyCode={household?.baseCurrencyCode ?? 'UYU'}
          refreshKey={refreshKey}
          onChanged={triggerRefresh}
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
    <AuthProvider>
      <AppGate />
    </AuthProvider>
  );
}
