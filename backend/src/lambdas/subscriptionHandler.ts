import type { APIGatewayProxyWebsocketEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';

const activeConnections = new Set<string>();

export const handler = async (
  event: APIGatewayProxyWebsocketEventV2,
): Promise<APIGatewayProxyResultV2> => {
  const { routeKey, connectionId } = event.requestContext;

  switch (routeKey) {
    case '$connect': {
      activeConnections.add(connectionId);
      console.log(JSON.stringify({ event: 'ws_connect', connectionId }));
      return { statusCode: 200, body: 'Connected' };
    }
    case '$disconnect': {
      activeConnections.delete(connectionId);
      console.log(JSON.stringify({ event: 'ws_disconnect', connectionId }));
      return { statusCode: 200, body: 'Disconnected' };
    }
    default: {
      console.log(
        JSON.stringify({
          event: 'ws_message',
          connectionId,
          routeKey,
          activeConnections: activeConnections.size,
        }),
      );
      return {
        statusCode: 200,
        body: JSON.stringify({
          acknowledged: true,
          connectionId,
          timestamp: new Date().toISOString(),
        }),
      };
    }
  }
};
