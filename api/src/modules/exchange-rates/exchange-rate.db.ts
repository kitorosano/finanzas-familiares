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
} from './exchange-rate.types.js';

interface ExchangeRateToBaseRow {
  rate_to_base: string;
}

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
      er.id::text AS id,
      er.from_currency_code AS "fromCurrencyCode",
      er.to_currency_code AS "toCurrencyCode",
      er.effective_date::text AS "effectiveDate",
      er.rate::text AS rate,
      er.source,
      er.notes,
      er.created_at AS "createdAt"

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
      id::text AS id,
      from_currency_code AS "fromCurrencyCode",
      to_currency_code AS "toCurrencyCode",
      effective_date::text AS "effectiveDate",
      rate::text AS rate,
      source,
      notes,
      created_at AS "createdAt"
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