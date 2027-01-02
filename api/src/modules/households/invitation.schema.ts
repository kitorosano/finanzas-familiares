import type { FastifySchema } from 'fastify';

import { EMAIL_PATTERN, UUID_PATTERN } from '../../constants/patterns.js';
import { SCHEMA_ADDITIONAL_PROPERTIES } from '../../constants/schema.js';
import {
  AUTH_DISPLAY_NAME_MIN_LENGTH,
  AUTH_EMAIL_MIN_LENGTH,
  AUTH_NEW_PASSWORD_MIN_LENGTH,
  AUTH_PASSWORD_MAX_LENGTH,
  AUTH_REGISTER_DISPLAY_NAME_MAX_LENGTH,
  AUTH_REGISTER_EMAIL_MAX_LENGTH,
} from '../auth/auth.constants.js';

export const CREATE_INVITATION_SCHEMA = {
  body: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    properties: {
      role: {
        type: 'string',
        enum: ['admin', 'member'],
      },
      invitedEmail: {
        type: ['string', 'null'],
        maxLength: AUTH_REGISTER_EMAIL_MAX_LENGTH,
      },
      expiresInDays: {
        type: 'integer',
        minimum: 1,
        maximum: 30,
      },
      maxUses: {
        type: 'integer',
        minimum: 1,
        maximum: 20,
      },
    },
  },
} satisfies FastifySchema;

export const INVITATION_ID_PARAMS_SCHEMA = {
  params: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    required: ['invitationId'],
    properties: {
      invitationId: {
        type: 'string',
        pattern: UUID_PATTERN,
      },
    },
  },
} satisfies FastifySchema;

export const INVITATION_TOKEN_PARAMS_SCHEMA = {
  params: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    required: ['token'],
    properties: {
      token: {
        type: 'string',
        minLength: 1,
        maxLength: 200,
      },
    },
  },
} satisfies FastifySchema;

export const ACCEPT_INVITATION_SCHEMA = {
  params: INVITATION_TOKEN_PARAMS_SCHEMA.params,
  body: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    required: ['displayName', 'email', 'password'],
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
    },
  },
} satisfies FastifySchema;
