import type { PoolClient } from 'pg';

import type { CurrencyCode } from '../../types/money.js';

interface ExchangeRateRow {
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
} as const;

/**
 * Resolves a currency conversion rate to the household base currency.
 *
 * effectiveDate must be the household-local calendar date associated
 * with the financial operation, not the server's current date.
 *
 * Returns 1 when both currencies are equal, or undefined when no
 * applicable historical exchange rate exists.
 */
export async function getExchangeRateToBase(
  client: PoolClient,
  fromCurrencyCode: CurrencyCode,
  baseCurrencyCode: CurrencyCode,
  effectiveDate: string,
): Promise<number | undefined> {
  if (fromCurrencyCode === baseCurrencyCode) {
    return 1;
  }

  const result = await client.query<ExchangeRateRow>(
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
