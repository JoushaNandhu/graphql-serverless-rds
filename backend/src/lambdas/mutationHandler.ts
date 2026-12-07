import type { APIGatewayProxyResult } from 'aws-lambda';
import {
  BadRequestError,
  executeLocalGraphQL,
  forwardToPrivateGraphQLServer,
  getHttpMethod,
  getOperationTypes,
  jsonResponse,
  parseGraphQLBody,
  type AnyApiGatewayEvent,
} from './shared.js';

export const handler = async (event: AnyApiGatewayEvent): Promise<APIGatewayProxyResult> => {
  if (getHttpMethod(event) === 'OPTIONS') {
    return jsonResponse(200, { ok: true });
  }

  try {
    const body = parseGraphQLBody(event);
    if (!body.query) {
      return jsonResponse(400, { error: 'Missing GraphQL mutation in request body' });
    }

    const operations = getOperationTypes(body.query);
    if (operations.length === 0 || operations.some((op) => op !== 'mutation')) {
      return jsonResponse(403, {
        error: 'mutationHandler only accepts GraphQL mutation operations',
      });
    }

    const usePrivateServer = process.env.FORWARD_TO_GRAPHQL_SERVER === 'true';
    const authorization = event.headers?.authorization ?? event.headers?.Authorization;
    const result = usePrivateServer
      ? await forwardToPrivateGraphQLServer(body, authorization)
      : await executeLocalGraphQL(body);

    return jsonResponse(200, result);
  } catch (err) {
    if (err instanceof BadRequestError) {
      return jsonResponse(400, { error: err.message });
    }
    console.error('mutationHandler error:', err);
    return jsonResponse(500, {
      error: err instanceof Error ? err.message : 'Internal server error',
    });
  }
};
