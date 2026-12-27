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
};
