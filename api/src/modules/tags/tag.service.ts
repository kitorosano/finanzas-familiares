import { withTransaction } from '../../db/transaction.js';
import { AppError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';
import { setAuditActor } from '../audit/audit-context.js';
import { writeAuditLog } from '../audit/audit.db.js';
import type { HouseholdScope } from '../authorization/authorization.types.js';
import { TAG_DEFAULT_COLOR } from './tag.constants.js';
import {
  createTag as createTagInDb,
  deleteTag as deleteTagInDb,
  getTagByIdWithClient,
  listTags as listTagsFromDb,
  updateTag as updateTagInDb,
} from './tag.db.js';
import type { CreateTagBody, TagRow, UpdateTagBody } from './tag.types.js';

function isTagConflict(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const pgError = error as { code?: string; constraint?: string };
  return (
    pgError.code === '23505' &&
    pgError.constraint === 'tags_household_name_unique'
  );
}

function normalizeTagName(raw: string): string {
  const cleaned = raw.trim().replace(/^#+/, '').replace(/\s+/g, ' ');
  if (!cleaned) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_TAG_NAME,
      'El nombre de la etiqueta no puede estar vacío',
    );
  }
  return cleaned;
}

export async function listTags(scope: HouseholdScope): Promise<TagRow[]> {
  return listTagsFromDb(scope.householdId);
}

export async function createTag(
  scope: HouseholdScope,
  body: CreateTagBody,
): Promise<TagRow> {
  const name = normalizeTagName(body.name);
  const color = body.color ?? TAG_DEFAULT_COLOR;

  try {
    return await withTransaction(async (client) => {
      await setAuditActor(client, scope.userId);
      const tagId = await createTagInDb(client, scope.householdId, name, color);
      if (!tagId) {
        throw new Error('Tag insert did not return an identifier');
      }
      const tag = await getTagByIdWithClient(client, scope.householdId, tagId);
      if (!tag) {
        throw new Error('Created tag could not be retrieved');
      }
      await writeAuditLog(client, scope, {
        action: 'create',
        entityName: 'tags',
        entityId: tag.id,
        newValues: { name: tag.name, color: tag.color },
      });
      return tag;
    });
  } catch (error) {
    if (isTagConflict(error)) {
      throw new AppError(
        409,
        ERROR_CODES.TAG_ALREADY_EXISTS,
        'Ya existe una etiqueta con ese nombre',
      );
    }
    throw error;
  }
}

export async function updateTag(
  scope: HouseholdScope,
  tagId: string,
  body: UpdateTagBody,
): Promise<TagRow> {
  try {
    return await withTransaction(async (client) => {
      await setAuditActor(client, scope.userId);
      const existing = await getTagByIdWithClient(
        client,
        scope.householdId,
        tagId,
      );
      if (!existing) {
        throw new AppError(
          404,
          ERROR_CODES.TAG_NOT_FOUND,
          'No se encontró la etiqueta en el hogar',
        );
      }

      const name =
        body.name !== undefined ? normalizeTagName(body.name) : existing.name;
      const color = body.color ?? existing.color;

      const ok = await updateTagInDb(
        client,
        scope.householdId,
        tagId,
        name,
        color,
      );
      if (!ok) {
        throw new Error('Tag update did not affect any row');
      }
      const updated = await getTagByIdWithClient(
        client,
        scope.householdId,
        tagId,
      );
      if (!updated) {
        throw new Error('Updated tag could not be retrieved');
      }

      await writeAuditLog(client, scope, {
        action: 'update',
        entityName: 'tags',
        entityId: updated.id,
        oldValues: { name: existing.name, color: existing.color },
        newValues: { name: updated.name, color: updated.color },
      });
      return updated;
    });
  } catch (error) {
    if (isTagConflict(error)) {
      throw new AppError(
        409,
        ERROR_CODES.TAG_ALREADY_EXISTS,
        'Ya existe una etiqueta con ese nombre',
      );
    }
    throw error;
  }
}

export async function deleteTag(
  scope: HouseholdScope,
  tagId: string,
): Promise<void> {
  await withTransaction(async (client) => {
    await setAuditActor(client, scope.userId);
    const existing = await getTagByIdWithClient(
      client,
      scope.householdId,
      tagId,
    );
    if (!existing) {
      throw new AppError(
        404,
        ERROR_CODES.TAG_NOT_FOUND,
        'No se encontró la etiqueta en el hogar',
      );
    }
    await deleteTagInDb(client, scope.householdId, tagId);
    await writeAuditLog(client, scope, {
      action: 'delete',
      entityName: 'tags',
      entityId: existing.id,
      oldValues: { name: existing.name, color: existing.color },
    });
  });
}
