import type { FastifySchema } from 'fastify';

import { CURRENCY_CODES } from '../../constants/money.js';
import { UUID_PATTERN } from '../../constants/patterns.js';
import {
  SCHEMA_ADDITIONAL_PROPERTIES,
  SCHEMA_MIN_PROPERTIES,
} from '../../constants/schema.js';

import {
  EXCHANGE_RATE_LIST_LIMIT_DEFAULT,
  EXCHANGE_RATE_LIST_LIMIT_MAX,
  EXCHANGE_RATE_LIST_LIMIT_MIN,
  EXCHANGE_RATE_LIST_OFFSET_DEFAULT,
  EXCHANGE_RATE_LIST_OFFSET_MIN,
  EXCHANGE_RATE_NOTES_MAX_LENGTH,
  EXCHANGE_RATE_SOURCE_MAX_LENGTH,
  EXCHANGE_RATE_SOURCE_MIN_LENGTH,
  EXCHANGE_RATE_VALUE_EXCLUSIVE_MINIMUM,
} from './exchange-rate.constants.js';

const uuidSchema = {
  type: 'string',
  pattern: UUID_PATTERN,
} as const;

const exchangeRateParamsSchema = {
  type: 'object',
  additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
  required: ['exchangeRateId'],
  properties: {
    exchangeRateId: uuidSchema,
  },
} as const;

const currencyCodeSchema = {
  type: 'string',
  enum: [...CURRENCY_CODES],
} as const;

const exchangeRateDateSchema = {
  type: 'string',
  format: 'date',
} as const;

const exchangeRateValueSchema = {
  type: 'number',
  exclusiveMinimum: EXCHANGE_RATE_VALUE_EXCLUSIVE_MINIMUM,
} as const;

const exchangeRateSourceSchema = {
  type: 'string',
  minLength: EXCHANGE_RATE_SOURCE_MIN_LENGTH,
  maxLength: EXCHANGE_RATE_SOURCE_MAX_LENGTH,
} as const;

const exchangeRateNotesSchema = {
  type: ['string', 'null'],
  maxLength: EXCHANGE_RATE_NOTES_MAX_LENGTH,
} as const;

export const EXCHANGE_RATE_LIST_SCHEMA = {
  querystring: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    properties: {
      fromCurrencyCode: currencyCodeSchema,

      toCurrencyCode: currencyCodeSchema,

      effectiveFrom: exchangeRateDateSchema,

      effectiveTo: exchangeRateDateSchema,

      limit: {
        type: 'integer',
        minimum: EXCHANGE_RATE_LIST_LIMIT_MIN,
        maximum: EXCHANGE_RATE_LIST_LIMIT_MAX,
        default: EXCHANGE_RATE_LIST_LIMIT_DEFAULT,
      },

      offset: {
        type: 'integer',
        minimum: EXCHANGE_RATE_LIST_OFFSET_MIN,
        default: EXCHANGE_RATE_LIST_OFFSET_DEFAULT,
      },
    },
  },
} satisfies FastifySchema;

export const EXCHANGE_RATE_DETAIL_SCHEMA = {
  params: exchangeRateParamsSchema,
} satisfies FastifySchema;

export const EXCHANGE_RATE_CREATE_SCHEMA = {
  body: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    required: [
      'fromCurrencyCode',
      'toCurrencyCode',
      'effectiveDate',
      'rate',
      'source',
    ],
    properties: {
      fromCurrencyCode: currencyCodeSchema,

      toCurrencyCode: currencyCodeSchema,

      effectiveDate: exchangeRateDateSchema,

      rate: exchangeRateValueSchema,

      source: exchangeRateSourceSchema,

      notes: exchangeRateNotesSchema,
    },
  },
} satisfies FastifySchema;

export const EXCHANGE_RATE_UPDATE_SCHEMA = {
  params: exchangeRateParamsSchema,

  body: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    minProperties: SCHEMA_MIN_PROPERTIES,
    properties: {
      fromCurrencyCode: currencyCodeSchema,

      toCurrencyCode: currencyCodeSchema,

      effectiveDate: exchangeRateDateSchema,

      rate: exchangeRateValueSchema,

      source: exchangeRateSourceSchema,

      notes: exchangeRateNotesSchema,
    },
  },
} satisfies FastifySchema;
