import test from 'node:test';
import assert from 'node:assert/strict';
import type { APIGatewayProxyEvent } from 'aws-lambda';

process.env.USE_IN_MEMORY_DB = 'true';

import { handler as queryHandler } from '../src/lambdas/queryHandler.js';
import { handler as mutationHandler } from '../src/lambdas/mutationHandler.js';
import { handler as healthHandler } from '../src/lambdas/healthHandler.js';

function mockEvent(body: unknown, httpMethod = 'POST'): APIGatewayProxyEvent {
  return {
    body: JSON.stringify(body),
    httpMethod,
    headers: { 'Content-Type': 'application/json' },
    multiValueHeaders: {},
    isBase64Encoded: false,
    path: '/graphql',
    pathParameters: null,
    queryStringParameters: null,
    multiValueQueryStringParameters: null,
    stageVariables: null,
    resource: '/graphql',
    requestContext: {} as APIGatewayProxyEvent['requestContext'],
  };
}

test('healthHandler returns 200 OK in in-memory mode', async () => {
  const res = await healthHandler();
  assert.equal(res.statusCode, 200);
  const payload = JSON.parse(res.body);
  assert.equal(payload.status, 'OK');
  assert.equal(payload.database, 'IN_MEMORY');
});

test('queryHandler lists seeded projects and rejects mutations', async () => {
  const queryRes = await queryHandler(
    mockEvent({
      query: 'query { projects { id name environment } }',
    }),
  );
  assert.equal(queryRes.statusCode, 200);
  const queryJson = JSON.parse(queryRes.body);
  assert.ok(Array.isArray(queryJson.data.projects));
  assert.ok(queryJson.data.projects.length >= 2);

  const rejectedRes = await queryHandler(
    mockEvent({
      query: 'mutation { createProject(input: { name: "Blocked" }) { id } }',
    }),
  );
  assert.equal(rejectedRes.statusCode, 403);
});

test('mutationHandler creates project and task, updates task, and rejects queries', async () => {
  const rejectedRes = await mutationHandler(
    mockEvent({
      query: 'query { projects { id } }',
    }),
  );
  assert.equal(rejectedRes.statusCode, 403);

  const createProjectRes = await mutationHandler(
    mockEvent({
      query: `mutation CreateProj($input: CreateProjectInput!) {
        createProject(input: $input) { id name environment }
      }`,
      variables: {
        input: {
          name: 'CI/CD Verification Project',
          description: 'Automated test project',
          environment: 'staging',
        },
      },
    }),
  );
  assert.equal(createProjectRes.statusCode, 200);
  const project = JSON.parse(createProjectRes.body).data.createProject;
  assert.equal(project.name, 'CI/CD Verification Project');

  const createTaskRes = await mutationHandler(
    mockEvent({
      query: `mutation CreateTask($input: CreateTaskInput!) {
        createTask(input: $input) { id title status priority }
      }`,
      variables: {
        input: {
          projectId: project.id,
          title: 'Verify Lambda RDS integration',
          priority: 'HIGH',
        },
      },
    }),
  );
  assert.equal(createTaskRes.statusCode, 200);
  const task = JSON.parse(createTaskRes.body).data.createTask;
  assert.equal(task.status, 'TODO');
  assert.equal(task.priority, 'HIGH');

  const updateTaskRes = await mutationHandler(
    mockEvent({
      query: `mutation UpdateTask($input: UpdateTaskInput!) {
        updateTask(input: $input) { id status }
      }`,
      variables: {
        input: { id: task.id, status: 'DONE' },
      },
    }),
  );
  assert.equal(updateTaskRes.statusCode, 200);
  assert.equal(JSON.parse(updateTaskRes.body).data.updateTask.status, 'DONE');
});
