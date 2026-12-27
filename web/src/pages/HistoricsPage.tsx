import { useCallback, useEffect, useState } from 'react';
import { HistoricalTrendsSection } from '../components/dashboard/HistoricalTrendsSection';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { api } from '../lib/api';
import type { DashboardTrends, DashboardTrendsWindow } from '../types/models';

export interface HistoricsPageProps {
  refreshKey: number;
  onManageRates: () => void;
}

export default function HistoricsPage({
  refreshKey,
  onManageRates,
}: HistoricsPageProps) {
  const [trends, setTrends] = useState<DashboardTrends | null>(null);
  const [trendsMonths, setTrendsMonths] = useState<DashboardTrendsWindow>(6);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTrends = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getDashboardTrends(trendsMonths);
      setTrends(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar los datos históricos.',
      );
    } finally {
      setLoading(false);
    }
  }, [trendsMonths]);

  useEffect(() => {
    void loadTrends();
  }, [loadTrends, refreshKey]);

  return (
    <div className="space-y-4">
      {error && (
        <ErrorAlert
          message={error}
          onRetry={() => {
            void loadTrends();
          }}
        />
      )}
      <HistoricalTrendsSection
        trends={trends}
        months={trendsMonths}
        loading={loading}
        onChangeMonths={setTrendsMonths}
        onManageRates={onManageRates}
      />
    </div>
  );
}
