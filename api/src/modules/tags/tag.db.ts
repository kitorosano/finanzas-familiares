import type { PoolClient } from 'pg';

import { db } from '../../db/pool.js';
import type { TagColor, TagRow } from './tag.types.js';

const TAG_SELECT = `
  SELECT
    tg.id::text AS id,
    tg.name,
    tg.color,
    COUNT(tt.transaction_id)::integer AS "usageCount",
    tg.created_at AS "createdAt"
  FROM tags tg
  LEFT JOIN transaction_tags tt
    ON tt.tag_id = tg.id
`;

export async function listTags(householdId: string): Promise<TagRow[]> {
  const result = await db.query<TagRow>(
    `
      ${TAG_SELECT}
      WHERE tg.household_id = $1
      GROUP BY tg.id
      ORDER BY lower(tg.name) ASC, tg.id ASC
    `,
    [householdId],
  );
  return result.rows;
}

export async function getTagByIdWithClient(
  client: PoolClient,
  householdId: string,
  tagId: string,
): Promise<TagRow | undefined> {
  const result = await client.query<TagRow>(
    `
      ${TAG_SELECT}
      WHERE tg.household_id = $1
        AND tg.id = $2
      GROUP BY tg.id
      LIMIT 1
    `,
    [householdId, tagId],
  );
  return result.rows[0];
}

export async function createTag(
  client: PoolClient,
  householdId: string,
  name: string,
  color: TagColor,
): Promise<string | undefined> {
  const result = await client.query<{ id: string }>(
    `
      INSERT INTO tags (household_id, name, color)
      VALUES ($1, $2, $3)
      RETURNING id::text AS id
    `,
    [householdId, name, color],
  );
  return result.rows[0]?.id;
}

export async function updateTag(
  client: PoolClient,
  householdId: string,
  tagId: string,
  name: string,
  color: TagColor,
): Promise<boolean> {
  const result = await client.query<{ id: string }>(
    `
      UPDATE tags
      SET name = $3, color = $4
      WHERE household_id = $1 AND id = $2
      RETURNING id::text AS id
    `,
    [householdId, tagId, name, color],
  );
  return result.rows.length > 0;
}

export async function deleteTag(
  client: PoolClient,
  householdId: string,
  tagId: string,
): Promise<boolean> {
  const result = await client.query<{ id: string }>(
    `
      DELETE FROM tags
      WHERE household_id = $1 AND id = $2
      RETURNING id::text AS id
    `,
    [householdId, tagId],
  );
  return result.rows.length > 0;
}

export async function findTagIdsInHousehold(
  client: PoolClient,
  householdId: string,
  tagIds: string[],
): Promise<string[]> {
  if (tagIds.length === 0) return [];
  const result = await client.query<{ id: string }>(
    `
      SELECT id::text AS id
      FROM tags
      WHERE household_id = $1
        AND id = ANY($2::uuid[])
    `,
    [householdId, tagIds],
  );
  return result.rows.map((r) => r.id);
}

export async function replaceTransactionTags(
  client: PoolClient,
  transactionId: string,
  tagIds: string[],
): Promise<void> {
  await client.query(
    `DELETE FROM transaction_tags WHERE transaction_id = $1`,
    [transactionId],
  );
  if (tagIds.length === 0) return;
  await client.query(
    `
      INSERT INTO transaction_tags (transaction_id, tag_id)
      SELECT $1::uuid, UNNEST($2::uuid[])
      ON CONFLICT DO NOTHING
    `,
    [transactionId, tagIds],
  );
}
