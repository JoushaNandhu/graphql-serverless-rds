-- PostgreSQL / AWS RDS Schema for GraphQL Serverless Architecture

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    environment VARCHAR(32) NOT NULL DEFAULT 'development',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'TODO' CHECK (status IN ('TODO', 'IN_PROGRESS', 'DONE')),
    priority VARCHAR(16) NOT NULL DEFAULT 'MEDIUM' CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH')),
    assignee VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tasks_project_id ON tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);

-- Seed data for initial verification
INSERT INTO projects (id, name, description, environment)
VALUES
    ('11111111-1111-4111-8111-111111111111', 'Serverless GraphQL Platform', 'Core AWS Lambda + ECS Fargate + RDS PostgreSQL stack', 'production'),
    ('22222222-2222-4222-8222-222222222222', 'Frontend CloudFront Portal', 'React SPA served via S3 and CloudFront with SSL', 'staging')
ON CONFLICT (id) DO NOTHING;

INSERT INTO tasks (project_id, title, status, priority, assignee)
VALUES
    ('11111111-1111-4111-8111-111111111111', 'Provision RDS PostgreSQL in private subnet', 'DONE', 'HIGH', 'devops-lead'),
    ('11111111-1111-4111-8111-111111111111', 'Configure ECS Fargate private GraphQL service', 'IN_PROGRESS', 'HIGH', 'cloud-eng'),
    ('22222222-2222-4222-8222-222222222222', 'Set up GitHub Actions CI/CD pipeline', 'TODO', 'MEDIUM', 'platform-eng')
ON CONFLICT DO NOTHING;
