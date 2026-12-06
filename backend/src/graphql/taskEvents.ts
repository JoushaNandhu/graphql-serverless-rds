import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';

const sqs = new SQSClient({
  region: process.env.AWS_REGION ?? 'ap-south-1',
});

export async function publishTaskEvent(
  payload: object,
  publishLocally: () => Promise<void>,
): Promise<void> {
  const queueUrl = process.env.TASK_EVENTS_QUEUE_URL;

  if (queueUrl) {
    await sqs.send(
      new SendMessageCommand({
        QueueUrl: queueUrl,
        MessageBody: JSON.stringify(payload),
      }),
    );
    return;
  }

  await publishLocally();
}

