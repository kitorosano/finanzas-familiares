import type { FastifyPluginAsync } from 'fastify';

import { env } from '../../config/env.js';
import { AppError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';

import {
  getHouseholdScope,
  requireAuthContext,
} from '../authorization/household-context.js';
import {
  REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_OPTIONS,
} from './auth.constants.js';
import {
  AUTH_CHANGE_PASSWORD_SCHEMA,
  AUTH_LOGIN_SCHEMA,
  AUTH_REGISTER_SCHEMA,
  AUTH_UPDATE_PROFILE_SCHEMA,
} from './auth.schema.js';
import {
  changeUserPassword,
  loginUser,
  refreshSession,
  registerUser,
  revokeSession,
  updateUserProfile,
} from './auth.service.js';
import { clearRefreshCookie } from './auth.utils.js';

import type {
  ChangePasswordBody,
  LoginBody,
  RegisterBody,
  UpdateProfileBody,
} from './auth.types.js';

export const authRoutes: FastifyPluginAsync = async (app) => {
  app.get('/config', async () => ({
    publicRegistrationEnabled: env.allowPublicRegistration,
  }));

  app.post<{ Body: RegisterBody }>(
    '/register',
    {
      config: {
        rateLimit: {
          max: 5,
          timeWindow: 15 * 60 * 1000,
        },
      },
      schema: AUTH_REGISTER_SCHEMA,
    },
    async (request, reply) => {
      const result = await registerUser(app, request.body, {
        ipAddress: request.ip || null,
        userAgent: request.headers['user-agent']?.slice(0, 512) ?? null,
      });

      reply.setCookie(
        REFRESH_COOKIE_NAME,
        result.refreshToken,
        REFRESH_COOKIE_OPTIONS,
      );

      return reply.code(201).send(result.authResponse);
    },
  );
  app.post<{ Body: LoginBody }>(
    '/login',
    {
      config: {
        rateLimit: {
          max: 5,
          timeWindow: 15 * 60 * 1000,
        },
      },
      schema: AUTH_LOGIN_SCHEMA,
    },
    async (request, reply) => {
      const result = await loginUser(
        app,
        request.body.email,
        request.body.password,
        request.body.householdId,
        {
          ipAddress: request.ip || null,
          userAgent: request.headers['user-agent']?.slice(0, 512) ?? null,
        },
      );

      reply.setCookie(
        REFRESH_COOKIE_NAME,
        result.refreshToken,
        REFRESH_COOKIE_OPTIONS,
      );

      return reply.code(200).send(result.authResponse);
    },
  );

  app.post(
    '/refresh',
    {
      config: {
        rateLimit: {
          max: 10,
          timeWindow: 60 * 1000,
        },
      },
    },
    async (request, reply) => {
      const refreshToken = request.cookies[REFRESH_COOKIE_NAME];

      if (!refreshToken) {
        clearRefreshCookie(reply);

        throw new AppError(
          401,
          ERROR_CODES.REFRESH_TOKEN_MISSING,
          'No existe una sesión para renovar',
        );
      }

      try {
        const result = await refreshSession(app, refreshToken);

        reply.setCookie(
          REFRESH_COOKIE_NAME,
          result.refreshToken,
          REFRESH_COOKIE_OPTIONS,
        );

        return reply.code(200).send(result.authResponse);
      } catch (error) {
        clearRefreshCookie(reply);
        throw error;
      }
    },
  );

  app.get(
    '/me',
    {
      preHandler: [app.authenticate],
    },
    async (request) => {
      if (!request.auth) {
        throw new AppError(
          401,
          ERROR_CODES.UNAUTHORIZED,
          'Se requiere una sesión autenticada',
        );
      }

      return {
        user: request.auth.user,
        household: request.auth.household,
        sessionId: request.auth.sessionId,
      };
    },
  );

  app.patch<{ Body: UpdateProfileBody }>(
    '/me',
    {
      preHandler: [app.authenticate],
      schema: AUTH_UPDATE_PROFILE_SCHEMA,
    },
    async (request, reply) => {
      const scope = getHouseholdScope(request);
      const user = await updateUserProfile(scope, request.body);

      return reply.code(200).send({ user });
    },
  );

  app.post(
    '/logout',
    {
      preHandler: [app.authenticate],
    },
    async (request, reply) => {
      if (!request.auth) {
        throw new AppError(
          401,
          ERROR_CODES.UNAUTHORIZED,
          'Se requiere una sesión autenticada',
        );
      }

      await revokeSession(request.auth.sessionId, request.auth.user.id);

      clearRefreshCookie(reply);

      return reply.code(200).send({
        message: 'Sesión cerrada correctamente',
      });
    },
  );

  app.post<{ Body: ChangePasswordBody }>(
    '/change-password',
    {
      preHandler: [app.authenticate],
      config: {
        rateLimit: {
          max: 5,
          timeWindow: 15 * 60 * 1000,
        },
      },
      schema: AUTH_CHANGE_PASSWORD_SCHEMA,
    },
    async (request, reply) => {
      const auth = requireAuthContext(request);
      const scope = getHouseholdScope(request);

      await changeUserPassword(scope, auth.sessionId, request.body);

      return reply.code(200).send({
        message: 'Contraseña actualizada correctamente',
      });
    },
  );
};
