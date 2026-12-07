# Architecture

## Overview

This project implements a GraphQL-based serverless and containerized architecture on AWS (`ap-south-1`, Account `782077129823`) with PostgreSQL RDS integration, Amazon Cognito JWT authentication, and SQS-backed live task events.

```mermaid
flowchart LR
  User["Browser (React + Vite SPA)"] -->|HTTPS + Cognito ID Token| APIGW["API Gateway HTTP API (yajrca3j88)"]
  User -->|Cognito Auth| Cognito["Amazon Cognito (ap-south-1_WWBoi9edE)"]
  APIGW -->|POST /graphql/query| LQuery["Lambda: queryHandler"]
  APIGW -->|POST /graphql/mutation| LMut["Lambda: mutationHandler"]
  APIGW -->|GET /health| LHealth["Lambda: healthHandler"]

  LQuery -->|VPC Private Subnets| RDS[("Amazon RDS PostgreSQL 18.3\n(database-1)")]
  LMut -->|VPC Private Subnets| RDS
  LHealth -->|VPC Private Subnets| RDS

  LQuery -->|GetSecretValue| SM["AWS Secrets Manager"]
  LMut -->|GetSecretValue| SM
  LHealth -->|GetSecretValue| SM

  LMut -->|SendMessage| SQS["SQS: graphql-task-events"]
  SQS -->|MaxReceiveCount=5| DLQ["SQS DLQ: graphql-task-events-dlq"]
  SQS -->|Long Polling 20s| ECS["ECS Fargate (Desired=1, Max=1)\nApollo GraphQL + graphql-ws"]
  ECS -->|RDS + Secrets| RDS
  ECS -.->|In-Process PubSub| User
```

## Components

| Component | AWS Resource | Purpose |
| --- | --- | --- |
| API Gateway | `yajrca3j88` (`devops-assessment-graphql-api`) | HTTP API (`prod` stage) with Cognito JWT Authorizer (`af3jy3`) |
| Lambda (Query) | `devops-assessment-graphql-query` | Executes GraphQL `query` operations (`dist/lambdas/queryHandler.handler`) |
| Lambda (Mutation) | `devops-assessment-graphql-mutation` | Executes GraphQL `mutation` operations and publishes events to SQS |
| Lambda (Health) | `devops-assessment-graphql-health` | Verifies RDS PostgreSQL connectivity |
| ECS Fargate | `grq-test-ap1-ecs-cluster-001` / `devops-assessment-backend-service` | Runs private Apollo Server v4 + `graphql-ws` + SQS consumer |
| Database | `database-1.clk6ai0q4kty.ap-south-1.rds.amazonaws.com` | Amazon RDS PostgreSQL (private, encrypted, `db.t4g.micro`) |
| Messaging | `graphql-task-events` + `graphql-task-events-dlq` | Decouples Lambda mutations from ECS WebSocket subscription fan-out |
| Frontend Hosting | `graphql-serverless-rds-frontend-782077129823-7581` | Private S3 bucket (`BlockPublicAcls/Policy = true`) |

## Known Architectural Constraint: Single-Task ECS PubSub

The ECS backend (`backend/src/graphql/taskEventConsumer.ts`) consumes messages from a standard SQS queue (`graphql-task-events`) and publishes them to an **in-process** `graphql-subscriptions` `PubSub` instance. Standard SQS delivers each message to only one consumer, so scaling ECS beyond `1` task would cause missed WebSocket subscription events for clients connected to other tasks.

- **Current safe configuration:** Keep ECS `DesiredCount=1` and Application Auto Scaling `MaxCapacity=1`.
- **Future multi-task path:** Replace local `PubSub` with Redis PubSub (ElastiCache) or fan out via SNS to per-task SQS queues.
