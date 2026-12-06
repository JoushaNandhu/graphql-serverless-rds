import type { APIGatewayProxyResult } from 'aws-lambda';
import { getRepository } from '../config/database.js';
import { jsonResponse } from './shared.js';

export const handler = async (): Promise<APIGatewayProxyResult> => {
  const repo = getRepository();
  const dbOk = await repo.healthCheck();

  return jsonResponse(dbOk ? 200 : 503, {
    status: dbOk ? 'OK' : 'DEGRADED',
    database: dbOk ? repo.getMode() : 'DISCONNECTED',
    timestamp: new Date().toISOString(),
    runtime: 'aws-lambda',
  });
};
