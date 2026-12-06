import type { FastifyPluginAsync } from 'fastify';

import { getHouseholdScope } from '../authorization/household-context.js';
import { DASHBOARD_SUMMARY_SCHEMA } from './dashboard.schema.js';
import { getDashboardSummary } from './dashboard.service.js';
import type { DashboardSummaryQuery } from './dashboard.types.js';

export const dashboardRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Querystring: DashboardSummaryQuery }>(
    '/summary',
    {
      preHandler: [app.authenticate],
      schema: DASHBOARD_SUMMARY_SCHEMA,
    },
    async (request) => {
      const scope = getHouseholdScope(request);

      return {
        data: await getDashboardSummary(scope, request.query),
      };
    },
  );
};
