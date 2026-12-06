import crypto from 'node:crypto';
import { Pool } from 'pg';
import { GetSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import { config } from './env.js';
import type {
  CreateProjectInput,
  CreateTaskInput,
  Project,
  Task,
  TaskPriority,
  TaskStatus,
  UpdateTaskInput,
} from '../types/domain.js';

export interface DataRepository {
  getMode(): 'IN_MEMORY' | 'RDS_POSTGRES';
  healthCheck(): Promise<boolean>;
  listProjects(): Promise<Project[]>;
  getProjectById(id: string): Promise<Project | null>;
  createProject(input: CreateProjectInput): Promise<Project>;
  deleteProject(id: string): Promise<boolean>;
  listTasks(projectId?: string): Promise<Task[]>;
  createTask(input: CreateTaskInput): Promise<Task>;
  updateTask(input: UpdateTaskInput): Promise<Task | null>;
  deleteTask(id: string): Promise<boolean>;
}

interface RdsSecretPayload {
  username?: string;
  password?: string;
  host?: string;
  port?: number;
  dbname?: string;
}

let cachedPool: Pool | null = null;

async function resolveDbCredentials(): Promise<{
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl: boolean | { rejectUnauthorized: boolean };
}> {
  const sslConfig = config.db.ssl ? { rejectUnauthorized: false } : false;

  if (!config.db.secretArn) {
    return {
      host: config.db.host,
      port: config.db.port,
      database: config.db.database,
      user: config.db.user,
      password: config.db.password,
      ssl: sslConfig,
    };
  }

  const smClient = new SecretsManagerClient({ region: config.awsRegion });
  const response = await smClient.send(
    new GetSecretValueCommand({ SecretId: config.db.secretArn }),
  );

  if (!response.SecretString) {
    throw new Error('Secrets Manager returned an empty SecretString for RDS credentials');
  }

  const secret = JSON.parse(response.SecretString) as RdsSecretPayload;
  return {
    host: secret.host ?? config.db.host,
    port: secret.port ?? config.db.port,
    database: secret.dbname ?? config.db.database,
    user: secret.username ?? config.db.user,
    password: secret.password ?? config.db.password,
    ssl: sslConfig,
  };
}

async function getPgPool(): Promise<Pool> {
  if (cachedPool) {
    return cachedPool;
  }

  const creds = await resolveDbCredentials();
  cachedPool = new Pool({
    host: creds.host,
    port: creds.port,
    database: creds.database,
    user: creds.user,
    password: creds.password,
    ssl: creds.ssl,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

  return cachedPool;
}

function mapProjectRow(row: Record<string, unknown>): Project {
  return {
    id: String(row.id),
    name: String(row.name),
    description: String(row.description ?? ''),
    environment: String(row.environment ?? 'development'),
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

function mapTaskRow(row: Record<string, unknown>): Task {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    title: String(row.title),
    status: String(row.status) as TaskStatus,
    priority: String(row.priority) as TaskPriority,
    assignee: row.assignee ? String(row.assignee) : null,
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

class PostgresRepository implements DataRepository {
  getMode(): 'RDS_POSTGRES' {
    return 'RDS_POSTGRES';
  }

  async healthCheck(): Promise<boolean> {
    try {
      const pool = await getPgPool();
      await pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  async listProjects(): Promise<Project[]> {
    const pool = await getPgPool();
    const { rows } = await pool.query(
      'SELECT id, name, description, environment, created_at, updated_at FROM projects ORDER BY created_at DESC',
    );
    return rows.map(mapProjectRow);
  }

  async getProjectById(id: string): Promise<Project | null> {
    const pool = await getPgPool();
    const { rows } = await pool.query(
      'SELECT id, name, description, environment, created_at, updated_at FROM projects WHERE id = $1',
      [id],
    );
    return rows[0] ? mapProjectRow(rows[0]) : null;
  }

  async createProject(input: CreateProjectInput): Promise<Project> {
    const pool = await getPgPool();
    const { rows } = await pool.query(
      `INSERT INTO projects (name, description, environment)
       VALUES ($1, $2, $3)
       RETURNING id, name, description, environment, created_at, updated_at`,
      [input.name.trim(), input.description?.trim() ?? '', input.environment?.trim() ?? 'development'],
    );
    return mapProjectRow(rows[0]);
  }

  async deleteProject(id: string): Promise<boolean> {
    const pool = await getPgPool();
    const { rowCount } = await pool.query('DELETE FROM projects WHERE id = $1', [id]);
    return (rowCount ?? 0) > 0;
  }

  async listTasks(projectId?: string): Promise<Task[]> {
    const pool = await getPgPool();
    if (projectId) {
      const { rows } = await pool.query(
        `SELECT id, project_id, title, status, priority, assignee, created_at, updated_at
         FROM tasks WHERE project_id = $1 ORDER BY created_at DESC`,
        [projectId],
      );
      return rows.map(mapTaskRow);
    }

    const { rows } = await pool.query(
      `SELECT id, project_id, title, status, priority, assignee, created_at, updated_at
       FROM tasks ORDER BY created_at DESC`,
    );
    return rows.map(mapTaskRow);
  }

  async createTask(input: CreateTaskInput): Promise<Task> {
    const pool = await getPgPool();
    const { rows } = await pool.query(
      `INSERT INTO tasks (project_id, title, priority, assignee)
       VALUES ($1, $2, $3, $4)
       RETURNING id, project_id, title, status, priority, assignee, created_at, updated_at`,
      [input.projectId, input.title.trim(), input.priority ?? 'MEDIUM', input.assignee ?? null],
    );
    return mapTaskRow(rows[0]);
  }

  async updateTask(input: UpdateTaskInput): Promise<Task | null> {
    const pool = await getPgPool();
    const existing = await pool.query(
      'SELECT id, project_id, title, status, priority, assignee FROM tasks WHERE id = $1',
      [input.id],
    );
    if (!existing.rows[0]) {
      return null;
    }

    const current = existing.rows[0];
    const nextTitle = input.title !== undefined ? input.title.trim() : current.title;
    const nextStatus = input.status ?? current.status;
    const nextPriority = input.priority ?? current.priority;
    const nextAssignee = input.assignee !== undefined ? input.assignee : current.assignee;

    const { rows } = await pool.query(
      `UPDATE tasks
       SET title = $2, status = $3, priority = $4, assignee = $5, updated_at = NOW()
       WHERE id = $1
       RETURNING id, project_id, title, status, priority, assignee, created_at, updated_at`,
      [input.id, nextTitle, nextStatus, nextPriority, nextAssignee],
    );
    return mapTaskRow(rows[0]);
  }

  async deleteTask(id: string): Promise<boolean> {
    const pool = await getPgPool();
    const { rowCount } = await pool.query('DELETE FROM tasks WHERE id = $1', [id]);
    return (rowCount ?? 0) > 0;
  }
}

class InMemoryRepository implements DataRepository {
  private projects: Project[];
  private tasks: Task[];

  constructor() {
    const now = new Date().toISOString();
    this.projects = [
      {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Serverless GraphQL Platform',
        description: 'Core AWS Lambda + ECS Fargate + RDS PostgreSQL stack',
        environment: 'production',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '22222222-2222-4222-8222-222222222222',
        name: 'Frontend CloudFront Portal',
        description: 'React SPA served via S3 and CloudFront with SSL',
        environment: 'staging',
        createdAt: now,
        updatedAt: now,
      },
    ];
    this.tasks = [
      {
        id: crypto.randomUUID(),
        projectId: '11111111-1111-4111-8111-111111111111',
        title: 'Provision RDS PostgreSQL in private subnet',
        status: 'DONE',
        priority: 'HIGH',
        assignee: 'devops-lead',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        projectId: '11111111-1111-4111-8111-111111111111',
        title: 'Configure ECS Fargate private GraphQL service',
        status: 'IN_PROGRESS',
        priority: 'HIGH',
        assignee: 'cloud-eng',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        projectId: '22222222-2222-4222-8222-222222222222',
        title: 'Set up GitHub Actions CI/CD pipeline',
        status: 'TODO',
        priority: 'MEDIUM',
        assignee: 'platform-eng',
        createdAt: now,
        updatedAt: now,
      },
    ];
  }

  getMode(): 'IN_MEMORY' {
    return 'IN_MEMORY';
  }

  async healthCheck(): Promise<boolean> {
    return true;
  }

  async listProjects(): Promise<Project[]> {
    return [...this.projects];
  }

  async getProjectById(id: string): Promise<Project | null> {
    return this.projects.find((p) => p.id === id) ?? null;
  }

  async createProject(input: CreateProjectInput): Promise<Project> {
    const now = new Date().toISOString();
    const project: Project = {
      id: crypto.randomUUID(),
      name: input.name.trim(),
      description: input.description?.trim() ?? '',
      environment: input.environment?.trim() ?? 'development',
      createdAt: now,
      updatedAt: now,
    };
    this.projects.unshift(project);
    return project;
  }

  async deleteProject(id: string): Promise<boolean> {
    const before = this.projects.length;
    this.projects = this.projects.filter((p) => p.id !== id);
    this.tasks = this.tasks.filter((t) => t.projectId !== id);
    return this.projects.length < before;
  }

  async listTasks(projectId?: string): Promise<Task[]> {
    if (projectId) {
      return this.tasks.filter((t) => t.projectId === projectId);
    }
    return [...this.tasks];
  }

  async createTask(input: CreateTaskInput): Promise<Task> {
    const projectExists = this.projects.some((p) => p.id === input.projectId);
    if (!projectExists) {
      throw new Error(`Project not found: ${input.projectId}`);
    }
    const now = new Date().toISOString();
    const task: Task = {
      id: crypto.randomUUID(),
      projectId: input.projectId,
      title: input.title.trim(),
      status: 'TODO',
      priority: input.priority ?? 'MEDIUM',
      assignee: input.assignee ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.tasks.unshift(task);
    return task;
  }

  async updateTask(input: UpdateTaskInput): Promise<Task | null> {
    const idx = this.tasks.findIndex((t) => t.id === input.id);
    if (idx === -1) {
      return null;
    }
    const current = this.tasks[idx];
    const updated: Task = {
      ...current,
      title: input.title !== undefined ? input.title.trim() : current.title,
      status: input.status ?? current.status,
      priority: input.priority ?? current.priority,
      assignee: input.assignee !== undefined ? input.assignee : current.assignee,
      updatedAt: new Date().toISOString(),
    };
    this.tasks[idx] = updated;
    return updated;
  }

  async deleteTask(id: string): Promise<boolean> {
    const before = this.tasks.length;
    this.tasks = this.tasks.filter((t) => t.id !== id);
    return this.tasks.length < before;
  }
}

let repoInstance: DataRepository | null = null;

export function getRepository(): DataRepository {
  if (!repoInstance) {
    const useInMemory = config.useInMemoryDb || process.env.USE_IN_MEMORY_DB === 'true';
    repoInstance = useInMemory ? new InMemoryRepository() : new PostgresRepository();
  }
  return repoInstance;
}
