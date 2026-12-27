import type { PoolClient } from 'pg';

import { db } from '../../db/pool.js';

import type { CurrencyCode } from '../../types/money.js';

import {
  EXCHANGE_RATE_LIST_LIMIT_DEFAULT,
  EXCHANGE_RATE_LIST_OFFSET_DEFAULT,
} from './exchange-rate.constants.js';

import type {
  CreateExchangeRateBody,
  ExchangeRateRow,
  ExchangeRatesListResult,
  ListExchangeRatesQuery,
  UpdateExchangeRateInput,
} from './exchange-rate.types.js';

interface ExchangeRateToBaseRow {
  rate_to_base: string;
}

const EXCHANGE_RATE_RETURNING_COLUMNS = `
  id::text AS id,
  from_currency_code AS "fromCurrencyCode",
  to_currency_code AS "toCurrencyCode",
  effective_date::text AS "effectiveDate",
  rate::text AS rate,
  source,
  notes,
  created_at AS "createdAt"
`;

const EXCHANGE_RATE_SELECT_COLUMNS = `
  er.id::text AS id,
  er.from_currency_code AS "fromCurrencyCode",
  er.to_currency_code AS "toCurrencyCode",
  er.effective_date::text AS "effectiveDate",
  er.rate::text AS rate,
  er.source,
  er.notes,
  er.created_at AS "createdAt"
`;

const EXCHANGE_RATE_QUERIES = {
  getToBase: `
    SELECT
      CASE
        WHEN er.from_currency_code = $1
          THEN er.rate
        ELSE 1 / er.rate
      END::text AS rate_to_base

    FROM exchange_rates er

    WHERE er.effective_date <= $3::date
      AND (
        (
          er.from_currency_code = $1
          AND er.to_currency_code = $2
        )
        OR
        (
          er.from_currency_code = $2
          AND er.to_currency_code = $1
        )
      )

    ORDER BY
      er.effective_date DESC,
      CASE
        WHEN er.from_currency_code = $1 THEN 0
        ELSE 1
      END,
      er.created_at DESC

    LIMIT 1
  `,

  list: `
    SELECT
      ${EXCHANGE_RATE_SELECT_COLUMNS}

    FROM exchange_rates er

    WHERE
      ($1::char(3) IS NULL
        OR er.from_currency_code = $1)

      AND ($2::char(3) IS NULL
        OR er.to_currency_code = $2)

      AND ($3::date IS NULL
        OR er.effective_date >= $3)

      AND ($4::date IS NULL
        OR er.effective_date <= $4)

    ORDER BY
      er.effective_date DESC,
      er.from_currency_code,
      er.to_currency_code,
      er.created_at DESC,
      er.id

    LIMIT $5
    OFFSET $6
  `,

  count: `
    SELECT COUNT(*)::integer AS total

    FROM exchange_rates er

    WHERE
      ($1::char(3) IS NULL
        OR er.from_currency_code = $1)

      AND ($2::char(3) IS NULL
        OR er.to_currency_code = $2)

      AND ($3::date IS NULL
        OR er.effective_date >= $3)

      AND ($4::date IS NULL
        OR er.effective_date <= $4)
  `,

  getById: `
    SELECT
      ${EXCHANGE_RATE_SELECT_COLUMNS}

    FROM exchange_rates er

    WHERE er.id = $1
  `,

  getByIdForUpdate: `
    SELECT
      ${EXCHANGE_RATE_SELECT_COLUMNS}

    FROM exchange_rates er

    WHERE er.id = $1

    FOR UPDATE
  `,

  insert: `
    INSERT INTO exchange_rates (
      from_currency_code,
      to_currency_code,
      effective_date,
      rate,
      source,
      notes
    )
    VALUES (
      $1,
      $2,
      $3::date,
      $4,
      $5,
      $6
    )

    RETURNING
      ${EXCHANGE_RATE_RETURNING_COLUMNS}
  `,

  update: `
    UPDATE exchange_rates

    SET
      from_currency_code = $2,
      to_currency_code = $3,
      effective_date = $4::date,
      rate = $5,
      source = $6,
      notes = $7

    WHERE id = $1

    RETURNING
      ${EXCHANGE_RATE_RETURNING_COLUMNS}
  `,

  deleteById: `
    DELETE FROM exchange_rates
    WHERE id = $1
    RETURNING id::text AS id
  `,
} as const;

export async function getExchangeRateToBase(
  client: PoolClient,
  fromCurrencyCode: CurrencyCode,
  baseCurrencyCode: CurrencyCode,
  effectiveDate: string,
): Promise<number | undefined> {
  if (fromCurrencyCode === baseCurrencyCode) {
    return 1;
  }

  const result = await client.query<ExchangeRateToBaseRow>(
    EXCHANGE_RATE_QUERIES.getToBase,
    [fromCurrencyCode, baseCurrencyCode, effectiveDate],
  );

  const rateValue = result.rows[0]?.rate_to_base;

  if (rateValue === undefined) {
    return undefined;
  }

  const rate = Number(rateValue);

  if (!Number.isFinite(rate) || rate <= 0) {
    throw new Error(
      `Invalid exchange rate returned for ${fromCurrencyCode}/${baseCurrencyCode}`,
    );
  }

  return rate;
}

export async function listExchangeRates(
  filters: ListExchangeRatesQuery,
): Promise<ExchangeRatesListResult> {
  const queryValues = [
    filters.fromCurrencyCode ?? null,
    filters.toCurrencyCode ?? null,
    filters.effectiveFrom ?? null,
    filters.effectiveTo ?? null,
  ];

  const limit =
    filters.limit ?? EXCHANGE_RATE_LIST_LIMIT_DEFAULT;

  const offset =
    filters.offset ?? EXCHANGE_RATE_LIST_OFFSET_DEFAULT;

  const [countResult, ratesResult] = await Promise.all([
    db.query<{ total: number }>(
      EXCHANGE_RATE_QUERIES.count,
      queryValues,
    ),

    db.query<ExchangeRateRow>(
      EXCHANGE_RATE_QUERIES.list,
      [...queryValues, limit, offset],
    ),
  ]);

  return {
    data: ratesResult.rows,
    pagination: {
      limit,
      offset,
      total: countResult.rows[0]?.total ?? 0,
    },
  };
}

export async function createExchangeRate(
  client: PoolClient,
  body: CreateExchangeRateBody,
): Promise<ExchangeRateRow | undefined> {
  const result = await client.query<ExchangeRateRow>(
    EXCHANGE_RATE_QUERIES.insert,
    [
      body.fromCurrencyCode,
      body.toCurrencyCode,
      body.effectiveDate,
      body.rate,
      body.source,
      body.notes ?? null,
    ],
  );

  return result.rows[0];
}

export async function getExchangeRateById(
  exchangeRateId: string,
): Promise<ExchangeRateRow | undefined> {
  const result = await db.query<ExchangeRateRow>(
    EXCHANGE_RATE_QUERIES.getById,
    [exchangeRateId],
  );

  return result.rows[0];
}

export async function getExchangeRateForUpdate(
  client: PoolClient,
  exchangeRateId: string,
): Promise<ExchangeRateRow | undefined> {
  const result = await client.query<ExchangeRateRow>(
    EXCHANGE_RATE_QUERIES.getByIdForUpdate,
    [exchangeRateId],
  );

  return result.rows[0];
}

export async function updateExchangeRate(
  client: PoolClient,
  exchangeRateId: string,
  input: UpdateExchangeRateInput,
): Promise<ExchangeRateRow | undefined> {
  const result = await client.query<ExchangeRateRow>(
    EXCHANGE_RATE_QUERIES.update,
    [
      exchangeRateId,
      input.fromCurrencyCode,
      input.toCurrencyCode,
      input.effectiveDate,
      input.rate,
      input.source,
      input.notes,
    ],
  );

  return result.rows[0];
}

export async function deleteExchangeRate(
  client: PoolClient,
  exchangeRateId: string,
): Promise<boolean> {
  const result = await client.query<{ id: string }>(
    EXCHANGE_RATE_QUERIES.deleteById,
    [exchangeRateId],
  );

  return (result.rowCount ?? 0) > 0;
}