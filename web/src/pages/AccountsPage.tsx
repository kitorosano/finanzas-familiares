import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Plus, Wallet } from 'lucide-react';
import { AccountCard } from '../components/accounts/AccountCard';
import { AccountFormModal } from '../components/accounts/AccountFormModal';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { IconButton } from '../components/ui/IconButton';
import { sortAccounts } from '../lib/accountForm';
import { api } from '../lib/api';
import type { Account, HouseholdMember } from '../types/models';

export interface AccountsPageProps {
  refreshKey: number;
  members: HouseholdMember[];
  onChanged: () => void;
  createTrigger?: number;
}

export default function AccountsPage({
  refreshKey,
  members,
  onChanged,
  createTrigger,
}: AccountsPageProps) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [showInactive, setShowInactive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const lastTriggerRef = useRef(createTrigger ?? 0);

  useEffect(() => {
    if (
      createTrigger &&
      createTrigger > 0 &&
      createTrigger !== lastTriggerRef.current
    ) {
      lastTriggerRef.current = createTrigger;
      setEditing(null);
      setModalOpen(true);
    }
  }, [createTrigger]);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.listAccounts({ includeInactive: showInactive });
      setAccounts(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar las cuentas.',
      );
    } finally {
      setLoading(false);
    }
  }, [showInactive]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts, refreshKey]);

  const sortedAccounts = useMemo(() => sortAccounts(accounts), [accounts]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h1 className="text-base font-semibold text-gray-900 dark:text-white">
            Cuentas
          </h1>
          <span className="rounded-full bg-gray-200/80 px-2 py-0.5 text-xs font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">
            {sortedAccounts.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <IconButton
            label={showInactive ? 'Ocultar inactivas' : 'Mostrar inactivas'}
            variant="outline"
            size="md"
            active={showInactive}
            onClick={() => setShowInactive((prev) => !prev)}
          >
            {showInactive ? (
              <Eye className="h-4 w-4" />
            ) : (
              <EyeOff className="h-4 w-4" />
            )}
          </IconButton>

          <IconButton
            label="Nueva cuenta"
            variant="primary"
            size="md"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
          </IconButton>
        </div>
      </div>

      {error && <ErrorAlert message={error} />}

      {loading ? (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-[152px] animate-pulse rounded-2xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800"
            />
          ))}
        </div>
      ) : sortedAccounts.length === 0 ? (
        <Card>
          <EmptyState icon={Wallet} message="No hay cuentas registradas." />
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 lg:grid-cols-4">
          {sortedAccounts.map((acc) => (
            <AccountCard
              key={acc.id}
              account={acc}
              onEdit={(item) => {
                setEditing(item);
                setModalOpen(true);
              }}
            />
          ))}
        </div>
      )}

      <AccountFormModal
        open={modalOpen}
        editing={editing}
        members={members}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        onSaved={onChanged}
      />
    </div>
  );
}
