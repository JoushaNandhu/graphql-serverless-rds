import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { WebSocketServer } from 'ws';
import { useServer } from 'graphql-ws/lib/use/ws';
import { config } from './config/env.js';
import { getRepository } from './config/database.js';
import { typeDefs } from './graphql/schema.js';
import { resolvers } from './graphql/resolvers.js';
import { startTaskEventConsumer } from './graphql/taskEventConsumer.js';
import { verifyCognitoToken } from './auth/cognito.js';

export async function createGraphQLServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const schema = makeExecutableSchema({ typeDefs, resolvers });

  const wsServer = new WebSocketServer({
    server: httpServer,
    path: '/graphql',
  });

  // Require a valid Cognito ID token for WebSocket connections.
  const serverCleanup = useServer(
    {
      schema,
      onConnect: async (ctx) => {
        const authorization = ctx.connectionParams?.authorization;

        if (
          typeof authorization !== 'string' ||
          !authorization.toLowerCase().startsWith('bearer ')
        ) {
          return false;
        }

        const token = authorization.slice(7).trim();
        return token.length > 0 && await verifyCognitoToken(token);
      },
    },
    wsServer,
  );

  const server = new ApolloServer({
    schema,
    plugins: [
      ApolloServerPluginDrainHttpServer({ httpServer }),
      {
        async serverWillStart() {
          return {
            async drainServer() {
              await serverCleanup.dispose();
            },
          };
        },
      },
    ],
  });

  await server.start();

  app.use(
    cors({
      origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(','),
      credentials: true,
    }),
  );

  app.use(express.json());

  // Public health endpoint for the ALB health check.
  app.get('/health', async (_req, res) => {
    const repo = getRepository();
    const dbOk = await repo.healthCheck();
    const statusCode = dbOk ? 200 : 503;

    res.status(statusCode).json({
      status: dbOk ? 'OK' : 'DEGRADED',
      database: dbOk ? repo.getMode() : 'DISCONNECTED',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
    });
  });

  // Require a valid Cognito ID token for HTTP GraphQL requests.
  app.use('/graphql', async (req, res, next) => {
    const authorization = req.headers.authorization;

    if (
      typeof authorization !== 'string' ||
      !authorization.toLowerCase().startsWith('bearer ')
    ) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const token = authorization.slice(7).trim();

    if (!token || !(await verifyCognitoToken(token))) {
      res.status(401).json({ error: 'Invalid or expired Cognito token' });
      return;
    }

    next();
  });

  app.use(
    '/graphql',
    expressMiddleware(server, {
      context: async ({ req }) => ({
        requestId: req.headers['x-request-id'] ?? undefined,
      }),
    }),
  );

  return { app, httpServer, server };
}

const isMain =
  process.argv[1]?.endsWith('server.ts') ||
  process.argv[1]?.endsWith('server.js');

if (isMain) {
  createGraphQLServer()
    .then(async ({ httpServer }) => {
      const stopConsumer = await startTaskEventConsumer();

      httpServer.listen(config.port, () => {
        console.log(
          JSON.stringify({
            level: 'info',
            message: 'Private GraphQL server started',
            port: config.port,
            dbMode: getRepository().getMode(),
            graphqlEndpoint: `http://localhost:${config.port}/graphql`,
            wsEndpoint: `ws://localhost:${config.port}/graphql`,
            sqsConsumer: Boolean(process.env.TASK_EVENTS_QUEUE_URL),
            cognitoAuthentication: true,
          }),
        );
      });

      const shutdown = () => {
        console.log('Shutting down GraphQL server...');
        stopConsumer();
        httpServer.close(() => process.exit(0));
      };

      process.once('SIGTERM', shutdown);
      process.once('SIGINT', shutdown);
    })
    .catch((err) => {
      console.error('Failed to start GraphQL server:', err);
      process.exit(1);
    });
}
