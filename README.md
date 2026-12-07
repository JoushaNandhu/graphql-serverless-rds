# GraphQL-Based Serverless Architecture with RDS Integration

This project implements a full-stack GraphQL application on AWS (`ap-south-1`) combining **API Gateway HTTP API + AWS Lambda** for serverless queries/mutations, **Amazon Cognito** for JWT authentication, **Amazon RDS PostgreSQL** with **AWS Secrets Manager**, **Amazon SQS (+ DLQ)** for asynchronous task events, **Amazon ECS Fargate** for Apollo Server + WebSocket subscriptions, and **private Amazon S3** for React SPA hosting.

## Repository Structure

- `backend/` — TypeScript + Node.js 22 backend:
  - `src/server.ts` — Apollo Server v4 + Express + `graphql-ws` WebSocket server + Cognito JWT middleware + `/health` endpoint.
  - `src/lambdas/` — AWS Lambda handlers (`queryHandler.ts`, `mutationHandler.ts`, `healthHandler.ts`, `subscriptionHandler.ts`).
  - `src/graphql/` — GraphQL schema, resolvers, SQS publisher (`taskEvents.ts`), and SQS consumer (`taskEventConsumer.ts`).
  - `src/config/database.ts` — PostgreSQL (`pg`) repository with AWS Secrets Manager + `USE_IN_MEMORY_DB=true` local mode.
  - `db/schema.sql` & `db/migrate.mjs` — RDS PostgreSQL schema, seed data, and migration runner.
  - `Dockerfile` — Multi-stage Node 22 Alpine image for ECS Fargate.
- `frontend/` — React + TypeScript + Vite SPA with Cognito auth (`amazon-cognito-identity-js`), `Dockerfile`, and `nginx.conf`.
- `infrastructure/` — AWS SAM template (`template.yaml`) and ECR lifecycle policy (`ecr-lifecycle-policy.json`).
- `scripts/` — Monitoring/safety setup (`setup-monitoring-and-safety.ps1`) and rollback helper (`rollback.ps1`).
- `.github/workflows/` — OIDC-authenticated GitHub Actions pipelines for backend/Lambda/ECS (`deploy.yml`) and frontend S3 (`deploy-frontend.yml`).
- `docker-compose.yml` — Local full-stack orchestration (`postgres:16-alpine` + `backend` + `frontend`).

## Quick Start (Local Development)

### Option A: Docker Compose (with PostgreSQL 16)

```powershell
docker compose up --build
```

### Option B: Local Node Dev Servers (In-Memory Mode)

```powershell
cd backend; copy .env.example .env; npm ci; npm run dev
cd frontend; copy .env.example .env; npm ci; npm run dev
```

- Frontend: `http://localhost:5173`
- Backend GraphQL: `http://localhost:4000/graphql`
- Backend Health: `http://localhost:4000/health`

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Monitoring & Alarms](docs/MONITORING.md)
- [Backup & Rollback](docs/ROLLBACK.md)
- [Security](docs/SECURITY.md)
- [Testing Guide](docs/TESTING.md)
- [Assessment Completion Checklist](docs/ASSESSMENT-COMPLETION.md)
