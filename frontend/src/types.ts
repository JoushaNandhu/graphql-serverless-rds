export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';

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

export interface Project {
  id: string;
  name: string;
  description: string;
  environment: string;
  createdAt: string;
  updatedAt: string;
  tasks?: Task[];
}

export interface HealthStatus {
  status: string;
  database: string;
  timestamp: string;
  uptimeSeconds: number;
}

export interface TaskEvent {
  action: 'CREATED' | 'UPDATED' | 'DELETED';
  task: Task;
  timestamp: string;
}
