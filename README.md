# GraphQL-Based Serverless Architecture with RDS Integration

This project implements the **Frontend** and **Backend** foundation for the DevOps Profile Assessment.

## Structure

- `backend/` — TypeScript + Node.js backend:
  - `src/server.ts` — Private GraphQL server (Apollo Server v4 + Express + `graphql-ws` subscriptions + `/health` endpoint) with `Dockerfile` for **AWS ECS Fargate**.
  - `src/lambdas/` — **AWS Lambda** handlers (`queryHandler.ts`, `mutationHandler.ts`, `subscriptionHandler.ts`, `healthHandler.ts`) for API Gateway + RDS integration.
  - `src/config/database.ts` — PostgreSQL (`pg`) repository with **AWS Secrets Manager** (`DB_SECRET_ARN`) + SSL support, plus an `USE_IN_MEMORY_DB=true` mode for instant local testing.
  - `db/schema.sql` — PostgreSQL schema and seed data for **AWS RDS**.
- `frontend/` — React + TypeScript + Vite SPA:
  - Interacts with the GraphQL backend via HTTP queries/mutations and WebSocket subscriptions (`graphql-ws`).

## Quick Start (Local Development)

### 1. Backend

```powershell
cd backend
copy .env.example .env
npm install
npm run dev
```

- GraphQL endpoint: `http://localhost:4000/graphql`
- WebSocket subscriptions: `ws://localhost:4000/graphql`
- Health check: `http://localhost:4000/health`

Run backend tests:

```powershell
npm test
```

### 2. Frontend

```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```

- Frontend URL: `http://localhost:5173`
