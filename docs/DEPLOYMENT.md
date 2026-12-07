# Deployment Guide

## Prerequisites

- AWS CLI v2 authenticated to account `782077129823` (`ap-south-1`) via `aws login`
- Node.js `22` (matching Lambda `nodejs22.x` and `backend/Dockerfile`)
- Docker Desktop (for local container builds)
- GitHub Actions OIDC role: `arn:aws:iam::782077129823:role/GitHubActions-GraphQL-Deployment`

## 1. Local Development

### In-Memory Mode (No PostgreSQL required)

```powershell
cd backend; copy .env.example .env; npm ci; npm run dev
cd frontend; copy .env.example .env; npm ci; npm run dev
```

### Full Stack with Docker Compose (PostgreSQL 16 + Backend + Frontend)

```powershell
docker compose up --build
```

- Frontend: `http://localhost:5173`
- Backend GraphQL: `http://localhost:4000/graphql`
- Backend Health: `http://localhost:4000/health`

## 2. CI/CD Automated Deployment (GitHub Actions)

1. **Backend & Lambdas** ([.github/workflows/deploy.yml](file:///c:/Users/nandh/.gemini/antigravity/scratch/graphql-serverless-rds/.github/workflows/deploy.yml)):
   - Runs on pushes to `master` touching `backend/**`.
   - Authenticates via GitHub OIDC (no long-lived AWS keys).
   - Runs `npm ci`, `npm run lint`, `npm test`, and `npm run build`.
   - Packages production `dist/` + `node_modules/` and updates **all three** Lambda functions (`devops-assessment-graphql-query`, `devops-assessment-graphql-mutation`, `devops-assessment-graphql-health`) with `--publish`.
   - Builds and pushes the Node 22 Docker image to ECR (`grp-test-api-ap1-ecr-bk-01:<sha>`), updates the ECS task definition (`devops-assessment-backend`), deploys to `devops-assessment-backend-service`, and verifies ECS + Lambda health.
2. **Frontend** ([.github/workflows/deploy-frontend.yml](file:///c:/Users/nandh/.gemini/antigravity/scratch/graphql-serverless-rds/.github/workflows/deploy-frontend.yml)):
   - Runs `npm ci`, `npm run lint`, and `npm run build` with `VITE_GRAPHQL_URL` and Cognito secrets.
   - Syncs `frontend/dist/` to private S3 bucket `graphql-serverless-rds-frontend-782077129823-7581`.

## 3. Infrastructure as Code (AWS SAM)

The SAM template at [infrastructure/template.yaml](file:///c:/Users/nandh/.gemini/antigravity/scratch/graphql-serverless-rds/infrastructure/template.yaml) models the API Gateway HTTP API, Cognito JWT Authorizer, all three Lambda functions, and the SQS + DLQ queues.

```powershell
sam validate -t infrastructure/template.yaml
```

## 4. Monitoring & Safe Scaling Setup

After `aws login`, run:

```powershell
.\scripts\setup-monitoring-and-safety.ps1
```

## 5. Frontend HTTPS Hosting Note

CloudFront distribution creation is currently restricted on this AWS account. The S3 bucket remains private (`BlockPublicAcls`, `IgnorePublicAcls`, `BlockPublicPolicy`, `RestrictPublicBuckets` all `true`). Do not expose an HTTP-only (`ws://`) WebSocket endpoint from an HTTPS frontend; `VITE_GRAPHQL_WS_URL` is kept empty in production until an ACM-backed HTTPS/WSS endpoint (CloudFront or custom domain ALB) is available.
