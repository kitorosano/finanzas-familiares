import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, ShieldCheck } from 'lucide-react';
import { api } from '../../lib/api';
import { AUDIT_ACTION_META, AUDIT_ENTITY_LABELS } from '../../lib/constants';
import { groupItemsByDate } from '../../lib/dateGroups';
import { cn } from '../../lib/format';
import type { AuditAction, AuditLogRow } from '../../types/models';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { ErrorAlert } from '../ui/ErrorAlert';
import { inputWhiteClass } from '../ui/FormFields';
import { LoadMoreButton } from '../ui/LoadMoreButton';

export interface AuditSectionProps {
  refreshKey: number;
}

const ACTION_OPTIONS: Array<{ value: '' | AuditAction; label: string }> = [
  { value: '', label: 'Todas las acciones' },
  { value: 'create', label: 'Crear' },
  { value: 'update', label: 'Editar' },
  { value: 'void', label: 'Anular' },
  { value: 'delete', label: 'Eliminar' },
];

const ENTITY_OPTIONS = [
  { value: '', label: 'Todas las entidades' },
  ...Object.entries(AUDIT_ENTITY_LABELS).map(([value, label]) => ({
    value,
    label,
  })),
];

function formatTimeOnly(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('es-UY', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function AuditSection({ refreshKey }: AuditSectionProps) {
  const [action, setAction] = useState<'' | AuditAction>('');
  const [entityName, setEntityName] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [rows, setRows] = useState<AuditLogRow[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const hasActiveFilters = Boolean(
    action || entityName || createdFrom || createdTo,
  );

  const loadPage = useCallback(
    async (cursor?: string) => {
      if (cursor) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const res = await api.listAuditLog({
          limit: 30,
          cursor,
          action: action || undefined,
          entityName: entityName || undefined,
          createdFrom: createdFrom || undefined,
          createdTo: createdTo || undefined,
        });
        setRows((prev) => (cursor ? [...prev, ...res.data] : res.data));
        setHasMore(res.pagination.hasMore);
        setNextCursor(res.pagination.nextCursor);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudo cargar el registro de auditoría.',
        );
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [action, entityName, createdFrom, createdTo],
  );

  useEffect(() => {
    void loadPage();
  }, [loadPage, refreshKey]);

  const groupedRows = useMemo(
    () => groupItemsByDate(rows, (row) => row.created_at),
    [rows],
  );

  const clearFilters = () => {
    setAction('');
    setEntityName('');
    setCreatedFrom('');
    setCreatedTo('');
  };

  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <select
          aria-label="Filtrar por acción"
          value={action}
          onChange={(e) => setAction(e.target.value as '' | AuditAction)}
          className={inputWhiteClass}
        >
          {ACTION_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por entidad"
          value={entityName}
          onChange={(e) => setEntityName(e.target.value)}
          className={inputWhiteClass}
        >
          {ENTITY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <input
          type="date"
          aria-label="Fecha desde"
          title="Fecha desde"
          value={createdFrom}
          onChange={(e) => setCreatedFrom(e.target.value)}
          className={inputWhiteClass}
        />

        <input
          type="date"
          aria-label="Fecha hasta"
          title="Fecha hasta"
          value={createdTo}
          onChange={(e) => setCreatedTo(e.target.value)}
          className={inputWhiteClass}
        />
      </div>

      {hasActiveFilters && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-blue-600 transition-colors hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/30"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Limpiar filtros</span>
          </button>
        </div>
      )}

      {error && (
        <ErrorAlert
          message={error}
          onRetry={() => {
            void loadPage();
          }}
        />
      )}

      <Card>
        {loading && rows.length === 0 ? (
          <div className="space-y-2 p-4">
            <div className="h-14 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
            <div className="h-14 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
            <div className="h-14 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            message="No hay registros de auditoría para este filtro"
            action={
              hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/30"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Limpiar filtros</span>
                </button>
              )
            }
          />
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-700/70">
            {groupedRows.map((group) => (
              <section key={group.dateKey}>
                <div className="flex items-center justify-between bg-gray-50/90 px-4 py-1.5 text-[11px] font-semibold text-gray-500 dark:bg-gray-900/40 dark:text-gray-400">
                  <span>{group.label}</span>
                  <span className="tabular-nums">{group.items.length}</span>
                </div>
                <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
                  {group.items.map((row) => {
                    const meta = AUDIT_ACTION_META[row.action];
                    const entityLabel =
                      AUDIT_ENTITY_LABELS[row.entity_name] ?? row.entity_name;
                    const isExpanded = expandedId === row.id;
                    const hasPayload = Boolean(row.old_values || row.new_values);

                    return (
                      <li key={row.id} className="px-4 py-3 text-xs">
                        <button
                          type="button"
                          disabled={!hasPayload}
                          onClick={() =>
                            setExpandedId(isExpanded ? null : row.id)
                          }
                          className="flex w-full items-center justify-between gap-2 text-left disabled:cursor-default"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={cn(
                                  'rounded-full border px-1.5 py-0.5 text-[10px] font-medium',
                                  meta.className,
                                )}
                              >
                                {meta.label}
                              </span>
                              <span className="font-semibold text-gray-900 dark:text-white">
                                {entityLabel}
                              </span>
                              <span className="font-mono text-[10px] text-gray-400">
                                #{row.entity_id.slice(0, 8)}
                              </span>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span className="text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
                              {formatTimeOnly(row.created_at)}
                            </span>
                            {hasPayload &&
                              (isExpanded ? (
                                <ChevronUp className="h-4 w-4 text-gray-400" />
                              ) : (
                                <ChevronDown className="h-4 w-4 text-gray-400" />
                              ))}
                          </div>
                        </button>

                        {isExpanded && hasPayload && (
                          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {row.old_values && (
                              <div className="overflow-x-auto rounded-lg border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-900/50">
                                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                                  Antes
                                </div>
                                <pre className="whitespace-pre-wrap break-all font-mono text-[10px] text-gray-700 dark:text-gray-300">
                                  {JSON.stringify(row.old_values, null, 2)}
                                </pre>
                              </div>
                            )}
                            {row.new_values && (
                              <div className="overflow-x-auto rounded-lg border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-900/50">
                                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                                  Después
                                </div>
                                <pre className="whitespace-pre-wrap break-all font-mono text-[10px] text-gray-700 dark:text-gray-300">
                                  {JSON.stringify(row.new_values, null, 2)}
                                </pre>
                              </div>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </Card>

      {hasMore && nextCursor && (
        <LoadMoreButton
          loading={loadingMore}
          onClick={() => void loadPage(nextCursor)}
        />
      )}
    </div>
  );
}
