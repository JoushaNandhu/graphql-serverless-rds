import {
  SQSClient,
  ReceiveMessageCommand,
  DeleteMessageCommand,
} from '@aws-sdk/client-sqs';
import { pubsub, TASK_CHANGED_TOPIC } from './resolvers.js';

const sqs = new SQSClient({
  region: process.env.AWS_REGION ?? 'ap-south-1',
});

export async function startTaskEventConsumer(): Promise<() => void> {
  const queueUrl = process.env.TASK_EVENTS_QUEUE_URL;

  if (!queueUrl) {
    console.log('TASK_EVENTS_QUEUE_URL not configured; SQS consumer disabled');
    return () => {};
  }

  let running = true;
  console.log('Starting SQS task event consumer');

  const poll = async (): Promise<void> => {
    while (running) {
      try {
        const result = await sqs.send(
          new ReceiveMessageCommand({
            QueueUrl: queueUrl,
            MaxNumberOfMessages: 10,
            WaitTimeSeconds: 20,
            VisibilityTimeout: 60,
          }),
        );

        for (const message of result.Messages ?? []) {
          if (!message.Body || !message.ReceiptHandle) continue;

          try {
            const payload = JSON.parse(message.Body);

            if (!payload?.taskChanged?.task || !payload?.taskChanged?.action) {
              throw new Error('Invalid task event message');
            }

            await pubsub.publish(TASK_CHANGED_TOPIC, payload);

            await sqs.send(
              new DeleteMessageCommand({
                QueueUrl: queueUrl,
                ReceiptHandle: message.ReceiptHandle,
              }),
            );
          } catch (error) {
            console.error('Failed to process SQS task event:', error);
          }
        }
      } catch (error) {
        if (running) {
          console.error('SQS polling error:', error);
          await new Promise((resolve) => setTimeout(resolve, 5000));
        }
      }
    }
  };

  void poll();

  return () => {
    running = false;
    console.log('Stopping SQS task event consumer');
  };
}
