import type { FastifySchema } from 'fastify';

import { CURRENCY_CODES } from '../../constants/money.js';
import { SCHEMA_ADDITIONAL_PROPERTIES } from '../../constants/schema.js';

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

const currencyCodeSchema = {
  type: 'string',
  enum: [...CURRENCY_CODES],
} as const;

const exchangeRateDateSchema = {
  type: 'string',
  format: 'date',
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

      rate: {
        type: 'number',
        exclusiveMinimum: EXCHANGE_RATE_VALUE_EXCLUSIVE_MINIMUM,
      },

      source: {
        type: 'string',
        minLength: EXCHANGE_RATE_SOURCE_MIN_LENGTH,
        maxLength: EXCHANGE_RATE_SOURCE_MAX_LENGTH,
      },

      notes: {
        type: ['string', 'null'],
        maxLength: EXCHANGE_RATE_NOTES_MAX_LENGTH,
      },
    },
  },
} satisfies FastifySchema;
