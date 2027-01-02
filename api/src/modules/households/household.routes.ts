import type { FastifyPluginAsync } from 'fastify';

import {
  getHouseholdScope,
  requireAuthContext,
} from '../authorization/household-context.js';
import { UPDATE_HOUSEHOLD_SCHEMA } from './household.schema.js';
import {
  getHouseholdDetail,
  updateHouseholdSettings,
} from './household.service.js';
import type { UpdateHouseholdBody } from './household.types.js';
import {
  CREATE_INVITATION_SCHEMA,
  INVITATION_ID_PARAMS_SCHEMA,
} from './invitation.schema.js';
import {
  createInvitation,
  listInvitations,
  revokeInvitation,
} from './invitation.service.js';
import type { CreateInvitationBody } from './invitation.types.js';

export const householdRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/',
    {
      preHandler: [app.authenticate],
    },
    async (request) => {
      const scope = getHouseholdScope(request);

      return {
        data: await getHouseholdDetail(scope),
      };
    },
  );

  app.patch<{ Body: UpdateHouseholdBody }>(
    '/',
    {
      preHandler: [app.authenticate],
      schema: UPDATE_HOUSEHOLD_SCHEMA,
    },
    async (request) => {
      const auth = requireAuthContext(request);
      const scope = getHouseholdScope(request);

      return {
        data: await updateHouseholdSettings(
          scope,
          auth.household.role,
          request.body,
        ),
      };
    },
  );

  app.get(
    '/invitations',
    {
      preHandler: [app.authenticate],
    },
    async (request) => {
      const auth = requireAuthContext(request);
      const scope = getHouseholdScope(request);

      return {
        data: await listInvitations(scope, auth.household.role),
      };
    },
  );

  app.post<{ Body: CreateInvitationBody }>(
    '/invitations',
    {
      preHandler: [app.authenticate],
      schema: CREATE_INVITATION_SCHEMA,
    },
    async (request, reply) => {
      const auth = requireAuthContext(request);
      const scope = getHouseholdScope(request);

      const data = await createInvitation(
        scope,
        auth.household.role,
        request.body,
      );

      return reply.code(201).send({ data });
    },
  );

  app.delete<{ Params: { invitationId: string } }>(
    '/invitations/:invitationId',
    {
      preHandler: [app.authenticate],
      schema: INVITATION_ID_PARAMS_SCHEMA,
    },
    async (request) => {
      const auth = requireAuthContext(request);
      const scope = getHouseholdScope(request);

      return {
        data: await revokeInvitation(
          scope,
          auth.household.role,
          request.params.invitationId,
        ),
      };
    },
  );
};
