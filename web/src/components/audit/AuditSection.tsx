import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Loader2, ShieldCheck } from 'lucide-react';
import { api } from '../../lib/api';
import { AUDIT_ACTION_META, AUDIT_ENTITY_LABELS } from '../../lib/constants';
import { cn, formatDateTime } from '../../lib/format';
import type { AuditAction, AuditLogRow } from '../../types/models';
import { Card, CardHeader } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { ErrorAlert } from '../ui/ErrorAlert';
import { inputWhiteClass } from '../ui/FormFields';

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

export function AuditSection({ refreshKey }: AuditSectionProps) {
  const [action, setAction] = useState<'' | AuditAction>('');
  const [entityName, setEntityName] = useState('');
  const [rows, setRows] = useState<AuditLogRow[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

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
    [action, entityName],
  );

  useEffect(() => {
    void loadPage();
  }, [loadPage, refreshKey]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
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
      </div>

      {error && (
        <ErrorAlert
          message={error}
          onRetry={() => {
            void loadPage();
          }}
        />
      )}

      <Card>
        <CardHeader
          icon={ShieldCheck}
          iconClassName="h-4 w-4 text-slate-600 dark:text-slate-300"
          title="Auditoría"
          count={rows.length}
        />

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
          />
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
            {rows.map((row) => {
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
                      <div className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
                        {formatDateTime(row.created_at)}
                      </div>
                    </div>

                    {hasPayload &&
                      (isExpanded ? (
                        <ChevronUp className="h-4 w-4 shrink-0 text-gray-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0 text-gray-400" />
                      ))}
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
        )}

        {hasMore && nextCursor && (
          <div className="border-t border-gray-100 p-3 text-center dark:border-gray-700/70">
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => void loadPage(nextCursor)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
            >
              {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Cargar más</span>
            </button>
          </div>
        )}
      </Card>
    </div>
  );
}
