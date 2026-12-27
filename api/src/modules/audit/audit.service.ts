import { AppError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';

import type { HouseholdScope } from '../authorization/authorization.types.js';

import { countAuditLogRows, listAuditLogRows } from './audit.db.js';
import { decodeAuditCursor, encodeAuditCursor } from './audit.utils.js';

import type { AuditLogResult, AuditQuerystring } from './audit.types.js';

export async function listAuditLog(
  scope: HouseholdScope,
  query: AuditQuerystring,
): Promise<AuditLogResult> {
  if (
    query.createdFrom &&
    query.createdTo &&
    query.createdFrom > query.createdTo
  ) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'La fecha inicial no puede ser posterior a la fecha final',
    );
  }

  const limit = query.limit ?? 50;
  const cursor = decodeAuditCursor(query.cursor);
  const offset = query.cursor ? 0 : (query.offset ?? 0);

  const [rows, total] = await Promise.all([
    listAuditLogRows(scope.householdId, {
      action: query.action,
      entityName: query.entityName,
      cursor,
      createdFrom: query.createdFrom,
      createdTo: query.createdTo,
      limit: limit + 1,
      offset,
    }),
    countAuditLogRows(scope.householdId, {
      action: query.action,
      entityName: query.entityName,
      createdFrom: query.createdFrom,
      createdTo: query.createdTo,
    }),
  ]);

  const hasMore = rows.length > limit;
  const data = rows.slice(0, limit);
  const lastRecord = data.at(-1);

  return {
    data,
    pagination: {
      limit,
      offset,
      total,
      hasMore,
      nextCursor: hasMore && lastRecord ? encodeAuditCursor(lastRecord) : null,
    },
  };
}
