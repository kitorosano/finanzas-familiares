import type { CurrencyCode } from '../../types/money.js';

export interface ListExchangeRatesQuery {
  fromCurrencyCode?: CurrencyCode;
  toCurrencyCode?: CurrencyCode;
  effectiveFrom?: string;
  effectiveTo?: string;
  limit?: number;
  offset?: number;
}

export interface ExchangeRateRow {
  id: string;
  fromCurrencyCode: CurrencyCode;
  toCurrencyCode: CurrencyCode;
  effectiveDate: string;
  rate: string;
  source: string | null;
  notes: string | null;
  createdAt: Date;
}

export interface ExchangeRatesListResult {
  data: ExchangeRateRow[];
  pagination: {
    limit: number;
    offset: number;
    total: number;
  };
}

export interface CreateExchangeRateBody {
  fromCurrencyCode: CurrencyCode;
  toCurrencyCode: CurrencyCode;
  effectiveDate: string;
  rate: number;
  source: string;
  notes?: string | null;
}