import { createClient, type Client } from 'graphql-ws';
import { getIdToken } from '../auth';

const API_BASE = (import.meta.env.VITE_GRAPHQL_URL ?? '').replace(/\/+$/, '');

export const GRAPHQL_URL = API_BASE;
export const GRAPHQL_WS_URL = import.meta.env.VITE_GRAPHQL_WS_URL ?? '';

interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string }>;
}

export async function graphqlRequest<T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> {
  const token = await getIdToken();

  if (!token) {
    throw new Error('Please sign in to continue.');
  }

  const isMutation = /^\s*mutation\b/i.test(query);
  const endpoint = `${API_BASE}/graphql/${isMutation ? 'mutation' : 'query'}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query, variables }),
  });

  const payload = (await response.json()) as GraphQLResponse<T>;

  if (!response.ok) {
    throw new Error(payload.errors?.map((e) => e.message).join('; ') || `HTTP error: ${response.status}`);
  }

  if (payload.errors?.length) {
    throw new Error(payload.errors.map((e) => e.message).join('; '));
  }

  if (!payload.data) {
    throw new Error('GraphQL response missing data');
  }

  return payload.data;
}

let wsClient: Client | null = null;

export function subscribeGraphQL<T>(
  query: string,
  variables: Record<string, unknown> | undefined,
  onData: (data: T) => void,
  onError?: (err: unknown) => void,
): () => void {
  if (!GRAPHQL_WS_URL) return () => {};

  if (!wsClient) {
    wsClient = createClient({
      url: GRAPHQL_WS_URL,
      connectionParams: async () => {
        const token = await getIdToken();
        if (!token) throw new Error('Please sign in to continue.');
        return { authorization: `Bearer ${token}` };
      },
      retryAttempts: 5,
    });
  }

  return wsClient.subscribe<T>(
    { query, variables },
    {
      next: (result) => {
        if (result.data) onData(result.data);
        if (result.errors?.length) onError?.(result.errors);
      },
      error: (err) => onError?.(err),
      complete: () => {},
    },
  );
}
