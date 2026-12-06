import { PubSub, withFilter } from 'graphql-subscriptions';
import { getRepository } from '../config/database.js';
import { publishTaskEvent } from './taskEvents.js';
import type {
  CreateProjectInput,
  CreateTaskInput,
  HealthStatus,
  Project,
  Task,
  UpdateTaskInput,
} from '../types/domain.js';

export const TASK_CHANGED_TOPIC = 'TASK_CHANGED';
export const pubsub = new PubSub();

interface TaskEventPayload {
  taskChanged: {
    action: 'CREATED' | 'UPDATED' | 'DELETED';
    task: Task;
    timestamp: string;
  };
}

async function emitTaskEvent(
  action: TaskEventPayload['taskChanged']['action'],
  task: Task,
): Promise<void> {
  const payload: TaskEventPayload = {
    taskChanged: {
      action,
      task,
      timestamp: new Date().toISOString(),
    },
  };

  await publishTaskEvent(
    payload,
    () => pubsub.publish(TASK_CHANGED_TOPIC, payload),
  );
}

export const resolvers = {
  Query: {
    health: async (): Promise<HealthStatus> => {
      const repo = getRepository();
      const dbOk = await repo.healthCheck();
      return {
        status: dbOk ? 'OK' : 'DEGRADED',
        database: dbOk ? repo.getMode() : 'DISCONNECTED',
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.floor(process.uptime()),
      };
    },
    projects: async (): Promise<Project[]> => {
      return getRepository().listProjects();
    },
    project: async (_: unknown, args: { id: string }): Promise<Project | null> => {
      return getRepository().getProjectById(args.id);
    },
    tasks: async (_: unknown, args: { projectId?: string }): Promise<Task[]> => {
      return getRepository().listTasks(args.projectId);
    },
  },

  Project: {
    tasks: async (parent: Project): Promise<Task[]> => {
      return getRepository().listTasks(parent.id);
    },
  },

  Mutation: {
    createProject: async (_: unknown, args: { input: CreateProjectInput }): Promise<Project> => {
      if (!args.input.name.trim()) {
        throw new Error('Project name is required');
      }
      return getRepository().createProject(args.input);
    },
    deleteProject: async (_: unknown, args: { id: string }): Promise<boolean> => {
      return getRepository().deleteProject(args.id);
    },
    createTask: async (_: unknown, args: { input: CreateTaskInput }): Promise<Task> => {
      if (!args.input.title.trim()) {
        throw new Error('Task title is required');
      }
      const task = await getRepository().createTask(args.input);
      await emitTaskEvent('CREATED', task);
      return task;
    },
    updateTask: async (_: unknown, args: { input: UpdateTaskInput }): Promise<Task | null> => {
      const updated = await getRepository().updateTask(args.input);
      if (updated) {
        await emitTaskEvent('UPDATED', updated);
      }
      return updated;
    },
    deleteTask: async (_: unknown, args: { id: string }): Promise<boolean> => {
      const existing = (await getRepository().listTasks()).find((t) => t.id === args.id);
      const deleted = await getRepository().deleteTask(args.id);
      if (deleted && existing) {
        await emitTaskEvent('DELETED', existing);
      }
      return deleted;
    },
  },

  Subscription: {
    taskChanged: {
      subscribe: withFilter(
        () => pubsub.asyncIterator([TASK_CHANGED_TOPIC]),
        (payload: TaskEventPayload | undefined, variables: { projectId?: string } | undefined) => {
          if (!payload) return false;
          if (!variables?.projectId) return true;
          return payload.taskChanged.task.projectId === variables.projectId;
        },
      ),
    },
  },
};
