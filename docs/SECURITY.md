# Security Documentation

## 1. Authentication & Authorization

- **API Gateway HTTP API (`yajrca3j88`):** Enforces `CognitoJwtAuthorizer` (`af3jy3`) on `POST /graphql/query`, `POST /graphql/mutation`, and `GET /health` using issuer `https://cognito-idp.ap-south-1.amazonaws.com/ap-south-1_WWBoi9edE` and audience `21j4f3fnp3ejbs0iv9ag1p25b1`.
- **ECS Express / Apollo Server ([backend/src/server.ts](file:///c:/Users/nandh/.gemini/antigravity/scratch/graphql-serverless-rds/backend/src/server.ts)):**
  - HTTP `/graphql` middleware validates `Authorization: Bearer <id-token>` via `aws-jwt-verify` ([backend/src/auth/cognito.ts](file:///c:/Users/nandh/.gemini/antigravity/scratch/graphql-serverless-rds/backend/src/auth/cognito.ts)) and rejects missing/invalid/expired tokens with HTTP `401`.
  - WebSocket `graphql-ws` `onConnect` requires a valid Cognito ID token in `connectionParams.authorization`.
  - `/health` remains unauthenticated for ALB target group health checks.

## 2. Secrets Management

- RDS credentials are stored in **AWS Secrets Manager** (`DB_SECRET_ARN`) and fetched at runtime in [backend/src/config/database.ts](file:///c:/Users/nandh/.gemini/antigravity/scratch/graphql-serverless-rds/backend/src/config/database.ts) and [backend/db/migrate.mjs](file:///c:/Users/nandh/.gemini/antigravity/scratch/graphql-serverless-rds/backend/db/migrate.mjs).
- No database passwords, access keys, or tokens are hardcoded or logged.
- Cognito token verification failures log only the error reason in structured JSON, never the raw JWT.

## 3. Network & Storage Security

- **RDS PostgreSQL (`database-1`):** `PubliclyAccessible = false`, `StorageEncrypted = true`, placed in private VPC subnets.
- **ECS Fargate:** `assignPublicIp = DISABLED`, non-root container user (`appuser` in [backend/Dockerfile](file:///c:/Users/nandh/.gemini/antigravity/scratch/graphql-serverless-rds/backend/Dockerfile)).
- **SQS:** `SqsManagedSseEnabled = true` on `graphql-task-events` and `graphql-task-events-dlq`.
- **S3 Frontend Bucket (`graphql-serverless-rds-frontend-782077129823-7581`):** All four S3 Block Public Access settings (`BlockPublicAcls`, `IgnorePublicAcls`, `BlockPublicPolicy`, `RestrictPublicBuckets`) are `true`.

## 4. CI/CD Least Privilege

- GitHub Actions authenticates using **OIDC** (`aws-actions/configure-aws-credentials@v4`) assuming `arn:aws:iam::782077129823:role/GitHubActions-GraphQL-Deployment` rather than long-lived IAM user access keys.
