# Configures safe ECS scaling (MaxCapacity=1), S3 versioning, ECR image retention,
# and CloudWatch alarms for Lambda, API Gateway, ECS, RDS, and SQS in ap-south-1.
# Run after authenticating with: aws login

$ErrorActionPreference = "Stop"
$Region = "ap-south-1"

Write-Host "1. Enforcing safe ECS Auto Scaling limits (MinCapacity=1, MaxCapacity=1)..."
aws application-autoscaling register-scalable-target `
  --service-namespace ecs `
  --resource-id service/grq-test-ap1-ecs-cluster-001/devops-assessment-backend-service `
  --scalable-dimension ecs:service:DesiredCount `
  --min-capacity 1 `
  --max-capacity 1 `
  --region $Region

Write-Host "2. Enabling S3 bucket versioning for frontend rollback..."
aws s3api put-bucket-versioning `
  --bucket graphql-serverless-rds-frontend-782077129823-7581 `
  --versioning-configuration Status=Enabled `
  --region $Region

Write-Host "3. Applying ECR lifecycle policy (retain last 10 images)..."
aws ecr put-lifecycle-policy `
  --repository-name grp-test-api-ap1-ecr-bk-01 `
  --lifecycle-policy-text file://infrastructure/ecr-lifecycle-policy.json `
  --region $Region | Out-Null

Write-Host "4. Creating CloudWatch Alarms..."

# Lambda Duration alarms (> 10000 ms)
foreach ($fn in @("devops-assessment-graphql-query", "devops-assessment-graphql-mutation", "devops-assessment-graphql-health")) {
  aws cloudwatch put-metric-alarm `
    --region $Region `
    --alarm-name "$fn-high-duration" `
    --alarm-description "Alert when $fn average duration exceeds 10s" `
    --namespace "AWS/Lambda" `
    --metric-name "Duration" `
    --dimensions Name=FunctionName,Value=$fn `
    --statistic Average `
    --period 300 `
    --evaluation-periods 2 `
    --threshold 10000 `
    --comparison-operator GreaterThanThreshold `
    --treat-missing-data notBreaching
}

# API Gateway 4xx and 5xx alarms
aws cloudwatch put-metric-alarm `
  --region $Region `
  --alarm-name "devops-assessment-apigw-4xx" `
  --alarm-description "Alert on elevated API Gateway 4xx errors" `
  --namespace "AWS/ApiGateway" `
  --metric-name "4xx" `
  --dimensions Name=ApiId,Value=yajrca3j88 Name=Stage,Value=prod `
  --statistic Sum `
  --period 300 `
  --evaluation-periods 1 `
  --threshold 20 `
  --comparison-operator GreaterThanOrEqualToThreshold `
  --treat-missing-data notBreaching

aws cloudwatch put-metric-alarm `
  --region $Region `
  --alarm-name "devops-assessment-apigw-5xx" `
  --alarm-description "Alert on any API Gateway 5xx server errors" `
  --namespace "AWS/ApiGateway" `
  --metric-name "5xx" `
  --dimensions Name=ApiId,Value=yajrca3j88 Name=Stage,Value=prod `
  --statistic Sum `
  --period 300 `
  --evaluation-periods 1 `
  --threshold 1 `
  --comparison-operator GreaterThanOrEqualToThreshold `
  --treat-missing-data notBreaching

# ECS Memory Utilization (> 80%)
aws cloudwatch put-metric-alarm `
  --region $Region `
  --alarm-name "devops-assessment-ecs-high-memory" `
  --alarm-description "Alert when ECS service memory utilization exceeds 80%" `
  --namespace "AWS/ECS" `
  --metric-name "MemoryUtilization" `
  --dimensions Name=ClusterName,Value=grq-test-ap1-ecs-cluster-001 Name=ServiceName,Value=devops-assessment-backend-service `
  --statistic Average `
  --period 300 `
  --evaluation-periods 2 `
  --threshold 80 `
  --comparison-operator GreaterThanThreshold `
  --treat-missing-data notBreaching

# RDS Connections (> 50 for db.t4g.micro) and Low Free Storage (< 2 GB)
aws cloudwatch put-metric-alarm `
  --region $Region `
  --alarm-name "devops-assessment-rds-high-connections" `
  --alarm-description "Alert when RDS connections exceed 50" `
  --namespace "AWS/RDS" `
  --metric-name "DatabaseConnections" `
  --dimensions Name=DBInstanceIdentifier,Value=database-1 `
  --statistic Average `
  --period 300 `
  --evaluation-periods 2 `
  --threshold 50 `
  --comparison-operator GreaterThanThreshold `
  --treat-missing-data notBreaching

aws cloudwatch put-metric-alarm `
  --region $Region `
  --alarm-name "devops-assessment-rds-low-storage" `
  --alarm-description "Alert when RDS free storage drops below 2 GB" `
  --namespace "AWS/RDS" `
  --metric-name "FreeStorageSpace" `
  --dimensions Name=DBInstanceIdentifier,Value=database-1 `
  --statistic Minimum `
  --period 300 `
  --evaluation-periods 1 `
  --threshold 2147483648 `
  --comparison-operator LessThanThreshold `
  --treat-missing-data notBreaching

# SQS Queue Depth (> 50) and DLQ Messages (>= 1)
aws cloudwatch put-metric-alarm `
  --region $Region `
  --alarm-name "devops-assessment-sqs-queue-depth" `
  --alarm-description "Alert when SQS task events queue backlog exceeds 50 messages" `
  --namespace "AWS/SQS" `
  --metric-name "ApproximateNumberOfMessagesVisible" `
  --dimensions Name=QueueName,Value=graphql-task-events `
  --statistic Maximum `
  --period 300 `
  --evaluation-periods 2 `
  --threshold 50 `
  --comparison-operator GreaterThanThreshold `
  --treat-missing-data notBreaching

aws cloudwatch put-metric-alarm `
  --region $Region `
  --alarm-name "devops-assessment-sqs-dlq-messages" `
  --alarm-description "Alert immediately when any message lands in the SQS DLQ" `
  --namespace "AWS/SQS" `
  --metric-name "ApproximateNumberOfMessagesVisible" `
  --dimensions Name=QueueName,Value=graphql-task-events-dlq `
  --statistic Sum `
  --period 60 `
  --evaluation-periods 1 `
  --threshold 1 `
  --comparison-operator GreaterThanOrEqualToThreshold `
  --treat-missing-data notBreaching

Write-Host "Monitoring and safety configuration complete."
