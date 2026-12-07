# Testing Guide

## 1. Local Automated Tests

### Backend Lint, Build, and Unit Tests
```powershell
cd backend
npm run lint
npm run build
npm test
```

Covered unit tests in [backend/tests/graphql.test.ts](file:///c:/Users/nandh/.gemini/antigravity/scratch/graphql-serverless-rds/backend/tests/graphql.test.ts):
1. `healthHandler` returns `200 OK` in `IN_MEMORY` mode.
2. `queryHandler` handles API Gateway v2 `OPTIONS` preflight and returns `400` on invalid JSON.
3. `queryHandler` lists seeded projects and rejects mutations with `403`.
4. `mutationHandler` creates, updates, and deletes projects/tasks, and rejects queries with `403`.
5. `publishTaskEvent` falls back to local `PubSub` when `TASK_EVENTS_QUEUE_URL` is unset.
6. `verifyCognitoToken` rejects empty, whitespace, and malformed JWTs.

### Frontend Lint and Production Build
```powershell
cd frontend
npm run lint
npm run build
```

## 2. Local Full-Stack Verification (Docker Compose)
```powershell
docker compose up --build -d
curl http://localhost:4000/health
```
Verified previously against `postgres:16-alpine` (`RDS_POSTGRES` mode) with schema auto-seeded from [backend/db/schema.sql](file:///c:/Users/nandh/.gemini/antigravity/scratch/graphql-serverless-rds/backend/db/schema.sql) and frontend returning HTTP `200` on `http://localhost:5173/`.

## 3. AWS Deployed Verification (Post `aws login`)

```powershell
# 1. Inspect ECS service & running tasks
aws ecs describe-services --cluster grq-test-ap1-ecs-cluster-001 --services devops-assessment-backend-service --region ap-south-1

# 2. Invoke Health Lambda
aws lambda invoke --function-name devops-assessment-graphql-health --payload '{}' --region ap-south-1 health-out.json

# 3. Verify API Gateway rejects unauthenticated requests (expect 401)
curl -i -X POST https://yajrca3j88.execute-api.ap-south-1.amazonaws.com/prod/graphql/query -H "Content-Type: application/json" -d '{"query":"{ projects { id } }"}'
```
