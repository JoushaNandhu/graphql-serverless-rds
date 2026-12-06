export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface Project {
  id: string;
  name: string;
  description: string;
  environment: string;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  projectId: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectInput {
  name: string;
  description?: string;
  environment?: string;
}

export interface CreateTaskInput {
  projectId: string;
  title: string;
  priority?: TaskPriority;
  assignee?: string;
}

export interface UpdateTaskInput {
  id: string;
  title?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assignee?: string | null;
}

export interface HealthStatus {
  status: 'OK' | 'DEGRADED';
  database: 'IN_MEMORY' | 'RDS_POSTGRES' | 'DISCONNECTED';
  timestamp: string;
  uptimeSeconds: number;
}
