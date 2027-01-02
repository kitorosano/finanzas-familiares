import type { FastifyPluginAsync } from 'fastify';

import {
  REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_OPTIONS,
} from '../auth/auth.constants.js';
import {
  ACCEPT_INVITATION_SCHEMA,
  INVITATION_TOKEN_PARAMS_SCHEMA,
} from './invitation.schema.js';
import {
  acceptInvitation,
  getPublicInvitationInfo,
} from './invitation.service.js';
import type { AcceptInvitationBody } from './invitation.types.js';

export const invitationPublicRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Params: { token: string } }>(
    '/:token',
    {
      config: {
        rateLimit: {
          max: 30,
          timeWindow: 15 * 60 * 1000,
        },
      },
      schema: INVITATION_TOKEN_PARAMS_SCHEMA,
    },
    async (request) => ({
      data: await getPublicInvitationInfo(request.params.token),
    }),
  );

  app.post<{ Params: { token: string }; Body: AcceptInvitationBody }>(
    '/:token/accept',
    {
      config: {
        rateLimit: {
          max: 5,
          timeWindow: 15 * 60 * 1000,
        },
      },
      schema: ACCEPT_INVITATION_SCHEMA,
    },
    async (request, reply) => {
      const result = await acceptInvitation(
        app,
        request.params.token,
        request.body,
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

      return reply.code(201).send(result.authResponse);
    },
  );
};
