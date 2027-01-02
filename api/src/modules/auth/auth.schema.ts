import type { FastifySchema } from 'fastify';

import { CURRENCY_CODES } from '../../constants/money.js';
import { EMAIL_PATTERN, UUID_PATTERN } from '../../constants/patterns.js';
import { SCHEMA_ADDITIONAL_PROPERTIES } from '../../constants/schema.js';

import {
  HOUSEHOLD_NAME_MAX_LENGTH,
  HOUSEHOLD_NAME_MIN_LENGTH,
  HOUSEHOLD_TIME_ZONE_MAX_LENGTH,
  HOUSEHOLD_TIME_ZONE_MIN_LENGTH,
} from '../households/household.constants.js';
import {
  AUTH_DISPLAY_NAME_MAX_LENGTH,
  AUTH_DISPLAY_NAME_MIN_LENGTH,
  AUTH_EMAIL_MAX_LENGTH,
  AUTH_EMAIL_MIN_LENGTH,
  AUTH_NEW_PASSWORD_MIN_LENGTH,
  AUTH_PASSWORD_MAX_LENGTH,
  AUTH_PASSWORD_MIN_LENGTH,
  AUTH_REGISTER_DISPLAY_NAME_MAX_LENGTH,
  AUTH_REGISTER_EMAIL_MAX_LENGTH,
} from './auth.constants.js';

const uuidSchema = {
  type: 'string',
  pattern: UUID_PATTERN,
} as const;

export const AUTH_LOGIN_SCHEMA = {
  body: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    required: ['email', 'password'],
    properties: {
      email: {
        type: 'string',
        minLength: AUTH_EMAIL_MIN_LENGTH,
        maxLength: AUTH_EMAIL_MAX_LENGTH,
        pattern: EMAIL_PATTERN,
      },
      password: {
        type: 'string',
        minLength: AUTH_PASSWORD_MIN_LENGTH,
        maxLength: AUTH_PASSWORD_MAX_LENGTH,
      },
      householdId: uuidSchema,
    },
  },
} satisfies FastifySchema;

export const AUTH_CHANGE_PASSWORD_SCHEMA = {
  body: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    required: ['currentPassword', 'newPassword'],
    properties: {
      currentPassword: {
        type: 'string',
        minLength: AUTH_PASSWORD_MIN_LENGTH,
        maxLength: AUTH_PASSWORD_MAX_LENGTH,
      },
      newPassword: {
        type: 'string',
        minLength: AUTH_NEW_PASSWORD_MIN_LENGTH,
        maxLength: AUTH_PASSWORD_MAX_LENGTH,
      },
    },
  },
} satisfies FastifySchema;

export const AUTH_UPDATE_PROFILE_SCHEMA = {
  body: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    required: ['displayName'],
    properties: {
      displayName: {
        type: 'string',
        minLength: AUTH_DISPLAY_NAME_MIN_LENGTH,
        maxLength: AUTH_DISPLAY_NAME_MAX_LENGTH,
      },
    },
  },
} satisfies FastifySchema;

export const AUTH_REGISTER_SCHEMA = {
  body: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    required: ['displayName', 'email', 'password', 'householdName'],
    properties: {
      displayName: {
        type: 'string',
        minLength: AUTH_DISPLAY_NAME_MIN_LENGTH,
        maxLength: AUTH_REGISTER_DISPLAY_NAME_MAX_LENGTH,
      },
      email: {
        type: 'string',
        minLength: AUTH_EMAIL_MIN_LENGTH,
        maxLength: AUTH_REGISTER_EMAIL_MAX_LENGTH,
        pattern: EMAIL_PATTERN,
      },
      password: {
        type: 'string',
        minLength: AUTH_NEW_PASSWORD_MIN_LENGTH,
        maxLength: AUTH_PASSWORD_MAX_LENGTH,
      },
      householdName: {
        type: 'string',
        minLength: HOUSEHOLD_NAME_MIN_LENGTH,
        maxLength: HOUSEHOLD_NAME_MAX_LENGTH,
      },
      baseCurrencyCode: {
        type: 'string',
        enum: [...CURRENCY_CODES],
      },
      timeZone: {
        type: 'string',
        minLength: HOUSEHOLD_TIME_ZONE_MIN_LENGTH,
        maxLength: HOUSEHOLD_TIME_ZONE_MAX_LENGTH,
      },
    },
  },
} satisfies FastifySchema;
