import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { graphql, parse, type DocumentNode } from 'graphql';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { typeDefs } from '../graphql/schema.js';
import { resolvers } from '../graphql/resolvers.js';
import { config } from '../config/env.js';

const schema = makeExecutableSchema({ typeDefs, resolvers });

export interface GraphQLRequestBody {
  query?: string;
  variables?: Record<string, unknown>;
  operationName?: string;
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

export function parseGraphQLBody(event: APIGatewayProxyEvent): GraphQLRequestBody {
  if (!event.body) {
    return {};
  }
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body, 'base64').toString('utf8')
    : event.body;
  return JSON.parse(raw) as GraphQLRequestBody;
}

export function getOperationTypes(query: string): string[] {
  const doc: DocumentNode = parse(query);
  return doc.definitions
    .filter((def) => def.kind === 'OperationDefinition')
    .map((def) => def.operation);
}

export async function executeLocalGraphQL(req: GraphQLRequestBody) {
  if (!req.query) {
    throw new Error('Missing GraphQL query');
  }
  return graphql({
    schema,
    source: req.query,
    variableValues: req.variables,
    operationName: req.operationName,
  });
}

export async function forwardToPrivateGraphQLServer(req: GraphQLRequestBody) {
  const response = await fetch(config.graphqlInternalUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  });

  if (!response.ok) {
    throw new Error(`Private GraphQL server responded with HTTP ${response.status}`);
  }

  return response.json();
}
