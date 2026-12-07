import test from 'node:test';
import assert from 'node:assert/strict';
import type { APIGatewayProxyEvent, APIGatewayProxyEventV2 } from 'aws-lambda';

process.env.USE_IN_MEMORY_DB = 'true';
delete process.env.TASK_EVENTS_QUEUE_URL;

import { handler as queryHandler } from '../src/lambdas/queryHandler.js';
import { handler as mutationHandler } from '../src/lambdas/mutationHandler.js';
import { handler as healthHandler } from '../src/lambdas/healthHandler.js';
import { verifyCognitoToken } from '../src/auth/cognito.js';
import { publishTaskEvent } from '../src/graphql/taskEvents.js';

function mockEvent(body: unknown, httpMethod = 'POST'): APIGatewayProxyEvent {
  return {
    body: typeof body === 'string' ? body : JSON.stringify(body),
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

function mockV2OptionsEvent(): APIGatewayProxyEventV2 {
  return {
    version: '2.0',
    routeKey: 'POST /graphql/query',
    rawPath: '/graphql/query',
    rawQueryString: '',
    headers: {},
    isBase64Encoded: false,
    requestContext: {
      accountId: '782077129823',
      apiId: 'yajrca3j88',
      domainName: 'yajrca3j88.execute-api.ap-south-1.amazonaws.com',
      domainPrefix: 'yajrca3j88',
      http: {
        method: 'OPTIONS',
        path: '/graphql/query',
        protocol: 'HTTP/1.1',
        sourceIp: '127.0.0.1',
        userAgent: 'node-test',
      },
      requestId: 'req-1',
      routeKey: 'POST /graphql/query',
      stage: 'prod',
      time: '',
      timeEpoch: Date.now(),
    },
  };
}

test('healthHandler returns 200 OK in in-memory mode', async () => {
  const res = await healthHandler();
  assert.equal(res.statusCode, 200);
  const payload = JSON.parse(res.body);
  assert.equal(payload.status, 'OK');
  assert.equal(payload.database, 'IN_MEMORY');
});

test('queryHandler handles OPTIONS preflight and rejects invalid JSON with 400', async () => {
  const optionsRes = await queryHandler(mockV2OptionsEvent());
  assert.equal(optionsRes.statusCode, 200);

  const badJsonRes = await queryHandler(mockEvent('{invalid-json'));
  assert.equal(badJsonRes.statusCode, 400);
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

test('mutationHandler creates, updates, and deletes project and task, and rejects queries', async () => {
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

  const deleteTaskRes = await mutationHandler(
    mockEvent({
      query: `mutation DeleteTask($id: ID!) { deleteTask(id: $id) }`,
      variables: { id: task.id },
    }),
  );
  assert.equal(deleteTaskRes.statusCode, 200);
  assert.equal(JSON.parse(deleteTaskRes.body).data.deleteTask, true);

  const deleteProjectRes = await mutationHandler(
    mockEvent({
      query: `mutation DeleteProj($id: ID!) { deleteProject(id: $id) }`,
      variables: { id: project.id },
    }),
  );
  assert.equal(deleteProjectRes.statusCode, 200);
  assert.equal(JSON.parse(deleteProjectRes.body).data.deleteProject, true);
});

test('publishTaskEvent falls back to local PubSub when SQS queue URL is unset', async () => {
  let called = false;
  await publishTaskEvent({ taskChanged: { action: 'CREATED' } }, async () => {
    called = true;
  });
  assert.equal(called, true);
});

test('verifyCognitoToken rejects empty and malformed tokens', async () => {
  assert.equal(await verifyCognitoToken(''), false);
  assert.equal(await verifyCognitoToken('   '), false);
  assert.equal(await verifyCognitoToken('not.a.valid.jwt'), false);
});
