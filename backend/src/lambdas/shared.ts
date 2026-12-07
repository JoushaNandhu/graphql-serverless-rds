import type { APIGatewayProxyEvent, APIGatewayProxyEventV2, APIGatewayProxyResult } from 'aws-lambda';
import { graphql, parse, type DocumentNode } from 'graphql';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { typeDefs } from '../graphql/schema.js';
import { resolvers } from '../graphql/resolvers.js';
import { config } from '../config/env.js';

const schema = makeExecutableSchema({ typeDefs, resolvers });

export type AnyApiGatewayEvent = APIGatewayProxyEvent | APIGatewayProxyEventV2;

export interface GraphQLRequestBody {
  query?: string;
  variables?: Record<string, unknown>;
  operationName?: string;
}

export class BadRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BadRequestError';
  }
}

export function getHttpMethod(event: AnyApiGatewayEvent): string {
  if ('httpMethod' in event && event.httpMethod) {
    return event.httpMethod.toUpperCase();
  }
  if ('requestContext' in event && event.requestContext && 'http' in event.requestContext) {
    return event.requestContext.http?.method?.toUpperCase() ?? 'POST';
  }
  return 'POST';
}

export function jsonResponse(statusCode: number, body: unknown): APIGatewayProxyResult {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': config.corsOrigin,
      'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Request-Id',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    },
    body: JSON.stringify(body),
  };
}

export function parseGraphQLBody(event: AnyApiGatewayEvent): GraphQLRequestBody {
  if (!event.body) {
    return {};
  }
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body, 'base64').toString('utf8')
    : event.body;

  try {
    return JSON.parse(raw) as GraphQLRequestBody;
  } catch {
    throw new BadRequestError('Invalid JSON in request body');
  }
}

export function getOperationTypes(query: string): string[] {
  try {
    const doc: DocumentNode = parse(query);
    return doc.definitions
      .filter((def) => def.kind === 'OperationDefinition')
      .map((def) => def.operation);
  } catch {
    throw new BadRequestError('Invalid GraphQL syntax');
  }
}

export async function executeLocalGraphQL(req: GraphQLRequestBody) {
  if (!req.query) {
    throw new BadRequestError('Missing GraphQL query');
  }
  return graphql({
    schema,
    source: req.query,
    variableValues: req.variables,
    operationName: req.operationName,
  });
}

export async function forwardToPrivateGraphQLServer(
  req: GraphQLRequestBody,
  authorization?: string,
) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authorization) {
    headers.Authorization = authorization;
  }

  const response = await fetch(config.graphqlInternalUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify(req),
  });

  if (!response.ok) {
    throw new Error(`Private GraphQL server responded with HTTP ${response.status}`);
  }

  return response.json();
}
