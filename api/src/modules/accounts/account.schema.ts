import type { FastifySchema } from 'fastify';

import { CURRENCY_CODES } from '../../constants/money.js';
import { UUID_PATTERN } from '../../constants/patterns.js';
import { SCHEMA_ADDITIONAL_PROPERTIES } from '../../constants/schema.js';

import {
  ACCOUNT_CREDIT_LIMIT_MINIMUM,
  ACCOUNT_INCLUDE_INACTIVE_DEFAULT,
  ACCOUNT_INSTITUTION_MAX_LENGTH,
  ACCOUNT_NAME_MAX_LENGTH,
  ACCOUNT_NAME_MIN_LENGTH,
  ACCOUNT_NOTES_MAX_LENGTH,
  ACCOUNT_PAYMENT_DUE_DAY_MAX,
  ACCOUNT_PAYMENT_DUE_DAY_MIN,
  ACCOUNT_PAYMENT_DUE_MONTH_OFFSET_MAX,
  ACCOUNT_PAYMENT_DUE_MONTH_OFFSET_MIN,
  ACCOUNT_STATEMENT_CLOSING_DAY_MAX,
  ACCOUNT_STATEMENT_CLOSING_DAY_MIN,
  ACCOUNT_TYPES,
} from './account.constants.js';

const uuidSchema = {
  type: 'string',
  pattern: UUID_PATTERN,
} as const;

export const ACCOUNT_LIST_SCHEMA = {
  querystring: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    properties: {
      accountType: {
        type: 'string',
        enum: [...ACCOUNT_TYPES],
      },
      currencyCode: {
        type: 'string',
        enum: [...CURRENCY_CODES],
      },
      includeInactive: {
        type: 'boolean',
        default: ACCOUNT_INCLUDE_INACTIVE_DEFAULT,
      },
    },
  },
} satisfies FastifySchema;

export const ACCOUNT_DETAIL_SCHEMA = {
  params: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    required: ['accountId'],
    properties: {
      accountId: uuidSchema,
    },
  },
} satisfies FastifySchema;

export const ACCOUNT_CREATE_SCHEMA = {
  body: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    required: ['name', 'accountType', 'currencyCode'],
    properties: {
      name: {
        type: 'string',
        minLength: ACCOUNT_NAME_MIN_LENGTH,
        maxLength: ACCOUNT_NAME_MAX_LENGTH,
      },
      accountType: {
        type: 'string',
        enum: [...ACCOUNT_TYPES],
      },
      currencyCode: {
        type: 'string',
        enum: [...CURRENCY_CODES],
      },
      institution: {
        type: ['string', 'null'],
        maxLength: ACCOUNT_INSTITUTION_MAX_LENGTH,
      },
      holderUserId: {
        type: ['string', 'null'],
        pattern: UUID_PATTERN,
      },
      openingBalance: {
        type: 'number',
      },
      openingBalanceDate: {
        type: 'string',
        format: 'date',
      },
      creditLimit: {
        type: ['number', 'null'],
        minimum: ACCOUNT_CREDIT_LIMIT_MINIMUM,
      },
      includeInNetWorth: {
        type: 'boolean',
      },
      statementClosingDay: {
        type: ['integer', 'null'],
        minimum: ACCOUNT_STATEMENT_CLOSING_DAY_MIN,
        maximum: ACCOUNT_STATEMENT_CLOSING_DAY_MAX,
      },
      paymentDueDay: {
        type: ['integer', 'null'],
        minimum: ACCOUNT_PAYMENT_DUE_DAY_MIN,
        maximum: ACCOUNT_PAYMENT_DUE_DAY_MAX,
      },
      paymentDueMonthOffset: {
        type: ['integer', 'null'],
        minimum: ACCOUNT_PAYMENT_DUE_MONTH_OFFSET_MIN,
        maximum: ACCOUNT_PAYMENT_DUE_MONTH_OFFSET_MAX,
      },
      notes: {
        type: ['string', 'null'],
        maxLength: ACCOUNT_NOTES_MAX_LENGTH,
      },
    },
  },
} satisfies FastifySchema;

export const ACCOUNT_UPDATE_SCHEMA = {
  params: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    required: ['accountId'],
    properties: {
      accountId: uuidSchema,
    },
  },
  body: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    minProperties: 1,
    properties: {
      name: {
        type: 'string',
        minLength: ACCOUNT_NAME_MIN_LENGTH,
        maxLength: ACCOUNT_NAME_MAX_LENGTH,
      },
      institution: {
        type: ['string', 'null'],
        maxLength: ACCOUNT_INSTITUTION_MAX_LENGTH,
      },
      holderUserId: {
        type: ['string', 'null'],
        pattern: UUID_PATTERN,
      },
      openingBalance: {
        type: 'number',
      },
      openingBalanceDate: {
        type: 'string',
        format: 'date',
      },
      creditLimit: {
        type: ['number', 'null'],
        minimum: ACCOUNT_CREDIT_LIMIT_MINIMUM,
      },
      includeInNetWorth: {
        type: 'boolean',
      },
      isActive: {
        type: 'boolean',
      },
      statementClosingDay: {
        type: ['integer', 'null'],
        minimum: ACCOUNT_STATEMENT_CLOSING_DAY_MIN,
        maximum: ACCOUNT_STATEMENT_CLOSING_DAY_MAX,
      },
      paymentDueDay: {
        type: ['integer', 'null'],
        minimum: ACCOUNT_PAYMENT_DUE_DAY_MIN,
        maximum: ACCOUNT_PAYMENT_DUE_DAY_MAX,
      },
      paymentDueMonthOffset: {
        type: ['integer', 'null'],
        minimum: ACCOUNT_PAYMENT_DUE_MONTH_OFFSET_MIN,
        maximum: ACCOUNT_PAYMENT_DUE_MONTH_OFFSET_MAX,
      },
      notes: {
        type: ['string', 'null'],
        maxLength: ACCOUNT_NOTES_MAX_LENGTH,
      },
    },
  },
} satisfies FastifySchema;
