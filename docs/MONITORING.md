# Monitoring and Alerting

## Existing & Configured CloudWatch Alarms (`ap-south-1`)

### Already Verified in AWS
- `devops-assessment-graphql-query-errors` (`AWS/Lambda` `Errors`)
- `devops-assessment-graphql-mutation-errors` (`AWS/Lambda` `Errors`)
- `devops-assessment-graphql-health-errors` (`AWS/Lambda` `Errors`)
- `devops-assessment-ecs-high-cpu` (`AWS/ECS` `CPUUtilization`)
- `devops-assessment-rds-high-cpu` (`AWS/RDS` `CPUUtilization`)

### Additional Alarms Scripted in [scripts/setup-monitoring-and-safety.ps1](file:///c:/Users/nandh/.gemini/antigravity/scratch/graphql-serverless-rds/scripts/setup-monitoring-and-safety.ps1)

| Alarm Name | Namespace | Metric | Threshold |
| --- | --- | --- | --- |
| `devops-assessment-graphql-query-high-duration` | `AWS/Lambda` | `Duration` | `> 10000 ms` (avg, 2x5m) |
| `devops-assessment-graphql-mutation-high-duration` | `AWS/Lambda` | `Duration` | `> 10000 ms` (avg, 2x5m) |
| `devops-assessment-graphql-health-high-duration` | `AWS/Lambda` | `Duration` | `> 10000 ms` (avg, 2x5m) |
| `devops-assessment-apigw-4xx` | `AWS/ApiGateway` | `4xx` | `>= 20` in 5m |
| `devops-assessment-apigw-5xx` | `AWS/ApiGateway` | `5xx` | `>= 1` in 5m |
| `devops-assessment-ecs-high-memory` | `AWS/ECS` | `MemoryUtilization` | `> 80%` (avg, 2x5m) |
| `devops-assessment-rds-high-connections` | `AWS/RDS` | `DatabaseConnections` | `> 50` (avg, 2x5m) |
| `devops-assessment-rds-low-storage` | `AWS/RDS` | `FreeStorageSpace` | `< 2 GB` (min, 5m) |
| `devops-assessment-sqs-queue-depth` | `AWS/SQS` | `ApproximateNumberOfMessagesVisible` (`graphql-task-events`) | `> 50` (max, 2x5m) |
| `devops-assessment-sqs-dlq-messages` | `AWS/SQS` | `ApproximateNumberOfMessagesVisible` (`graphql-task-events-dlq`) | `>= 1` in 1m |

## Notifications

To attach email/Slack notifications without hardcoding unconfirmed addresses, create an SNS topic, confirm the subscription manually, and pass `--alarm-actions <SNS_TOPIC_ARN>` to `aws cloudwatch put-metric-alarm`.
