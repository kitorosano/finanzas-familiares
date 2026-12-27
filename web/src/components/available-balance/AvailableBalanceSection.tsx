import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import type { AvailableBalance, MoreSection } from '../../types/models';
import { AvailableBalanceCard } from '../dashboard/AvailableBalanceCard';
import { ErrorAlert } from '../ui/ErrorAlert';

export interface AvailableBalanceSectionProps {
  refreshKey: number;
  onNavigateSection: (section: MoreSection) => void;
}

export function AvailableBalanceSection({
  refreshKey,
  onNavigateSection,
}: AvailableBalanceSectionProps) {
  const [data, setData] = useState<AvailableBalance | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAvailableBalance();
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo calcular el disponible real.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  return (
    <div className="space-y-4">
      {error && (
        <ErrorAlert
          message={error}
          onRetry={() => {
            void load();
          }}
        />
      )}

      {loading && !data ? (
        <div className="space-y-4">
          <div className="h-36 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" />
          <div className="h-48 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" />
          <div className="h-44 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" />
        </div>
      ) : data ? (
        <AvailableBalanceCard
          data={data}
          onManageRates={() => onNavigateSection('rates')}
        />
      ) : null}
    </div>
  );
}
