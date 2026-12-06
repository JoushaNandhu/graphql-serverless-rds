import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import {
  executeLocalGraphQL,
  forwardToPrivateGraphQLServer,
  getOperationTypes,
  jsonResponse,
  parseGraphQLBody,
} from './shared.js';

export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  if (event.httpMethod === 'OPTIONS') {
    return jsonResponse(200, { ok: true });
  }

  try {
    const body = parseGraphQLBody(event);
    if (!body.query) {
      return jsonResponse(400, { error: 'Missing GraphQL mutation in request body' });
    }

    const operations = getOperationTypes(body.query);
    if (operations.some((op) => op !== 'mutation')) {
      return jsonResponse(403, {
        error: 'mutationHandler only accepts GraphQL mutation operations',
      });
    }

    const usePrivateServer = process.env.FORWARD_TO_GRAPHQL_SERVER === 'true';
    const result = usePrivateServer
      ? await forwardToPrivateGraphQLServer(body)
      : await executeLocalGraphQL(body);

    return jsonResponse(200, result);
  } catch (err) {
    console.error('mutationHandler error:', err);
    return jsonResponse(500, {
      error: err instanceof Error ? err.message : 'Internal server error',
    });
  }
};
