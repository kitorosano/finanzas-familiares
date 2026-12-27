import type { PoolClient } from 'pg';

import { db } from '../../db/pool.js';

import type { HouseholdScope } from '../authorization/authorization.types.js';

import type {
  AuditAction,
  AuditCursor,
  AuditLogInput,
  AuditLogRow,
} from './audit.types.js';

const AUDIT_QUERIES = {
  insert: `
    INSERT INTO audit_log (
      household_id,
      user_id,
      action,
      entity_name,
      entity_id,
      old_values,
      new_values
    )
    VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb)
  `,
  list: `
    SELECT
      al.id::text AS id,
      al.user_id::text AS user_id,
      al.action,
      al.entity_name,
      al.entity_id::text AS entity_id,
      al.old_values,
      al.new_values,
      al.created_at

    FROM audit_log al
    INNER JOIN households h
      ON h.id = al.household_id

    WHERE al.household_id = $1
      AND ($2::varchar IS NULL OR al.action = $2)
      AND ($3::varchar IS NULL OR al.entity_name = $3)
      AND (
        $4::timestamptz IS NULL
        OR (al.created_at, al.id) < ($4::timestamptz, $5::bigint)
      )
      AND ($6::date IS NULL OR al.created_at >= ($6::date::timestamp AT TIME ZONE h.time_zone))
      AND ($7::date IS NULL OR al.created_at < (($7::date + 1)::timestamp AT TIME ZONE h.time_zone))

    ORDER BY al.created_at DESC, al.id DESC

    LIMIT $8 OFFSET $9
  `,
  count: `
    SELECT COUNT(*)::integer AS total

    FROM audit_log al
    INNER JOIN households h
      ON h.id = al.household_id

    WHERE al.household_id = $1
      AND ($2::varchar IS NULL OR al.action = $2)
      AND ($3::varchar IS NULL OR al.entity_name = $3)
      AND ($4::date IS NULL OR al.created_at >= ($4::date::timestamp AT TIME ZONE h.time_zone))
      AND ($5::date IS NULL OR al.created_at < (($5::date + 1)::timestamp AT TIME ZONE h.time_zone))
  `,
} as const;

export async function writeAuditLog(
  client: PoolClient,
  scope: HouseholdScope,
  entry: AuditLogInput,
): Promise<void> {
  await client.query(AUDIT_QUERIES.insert, [
    scope.householdId,
    scope.userId,
    entry.action,
    entry.entityName,
    entry.entityId,
    entry.oldValues == null ? null : JSON.stringify(entry.oldValues),
    entry.newValues == null ? null : JSON.stringify(entry.newValues),
  ]);
}

export async function listAuditLogRows(
  householdId: string,
  filters: {
    action: AuditAction | undefined;
    entityName: string | undefined;
    cursor: AuditCursor | null;
    createdFrom?: string | undefined;
    createdTo?: string | undefined;
    limit: number;
    offset?: number | undefined;
  },
): Promise<AuditLogRow[]> {
  const result = await db.query<AuditLogRow>(AUDIT_QUERIES.list, [
    householdId,
    filters.action ?? null,
    filters.entityName ?? null,
    filters.cursor?.createdAt ?? null,
    filters.cursor?.id ?? null,
    filters.createdFrom ?? null,
    filters.createdTo ?? null,
    filters.limit,
    filters.offset ?? 0,
  ]);

  return result.rows;
}

export async function countAuditLogRows(
  householdId: string,
  filters: {
    action: AuditAction | undefined;
    entityName: string | undefined;
    createdFrom?: string | undefined;
    createdTo?: string | undefined;
  },
): Promise<number> {
  const result = await db.query<{ total: number }>(AUDIT_QUERIES.count, [
    householdId,
    filters.action ?? null,
    filters.entityName ?? null,
    filters.createdFrom ?? null,
    filters.createdTo ?? null,
  ]);

  return result.rows[0]?.total ?? 0;
}
