import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { graphqlRequest, GRAPHQL_URL, subscribeGraphQL } from './graphql/client';
import {
  CREATE_PROJECT,
  CREATE_TASK,
  DELETE_PROJECT,
  DELETE_TASK,
  GET_INITIAL_DATA,
  TASK_CHANGED_SUBSCRIPTION,
  UPDATE_TASK,
} from './graphql/operations';
import type {
  HealthStatus,
  Project,
  Task,
  TaskEvent,
  TaskPriority,
  TaskStatus,
} from './types';

export default function App() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [events, setEvents] = useState<TaskEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Project form
  const [projectName, setProjectName] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [projectEnv, setProjectEnv] = useState('development');

  // Task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('MEDIUM');
  const [taskAssignee, setTaskAssignee] = useState('');

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const data = await graphqlRequest<{
        health: HealthStatus;
        projects: Project[];
      }>(GET_INITIAL_DATA);
      setHealth(data.health);
      setProjects(data.projects);
      setSelectedProjectId((prev) =>
        prev && data.projects.some((p) => p.id === prev)
          ? prev
          : data.projects[0]?.id ?? '',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect to GraphQL API');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const unsubscribe = subscribeGraphQL<{ taskChanged: TaskEvent }>(
      TASK_CHANGED_SUBSCRIPTION,
      undefined,
      (payload) => {
        setEvents((prev) => [payload.taskChanged, ...prev].slice(0, 15));
        void loadData();
      },
      () => {
        // Subscription reconnects automatically if backend restarts
      },
    );
    return unsubscribe;
  }, [loadData]);

  const selectedProject = projects.find((p) => p.id === selectedProjectId) ?? null;
  const tasks: Task[] = selectedProject?.tasks ?? [];

  async function handleCreateProject(e: FormEvent) {
    e.preventDefault();
    if (!projectName.trim()) return;
    try {
      setError(null);
      const res = await graphqlRequest<{ createProject: Project }>(CREATE_PROJECT, {
        input: {
          name: projectName.trim(),
          description: projectDesc.trim(),
          environment: projectEnv,
        },
      });
      setProjectName('');
      setProjectDesc('');
      setSelectedProjectId(res.createProject.id);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create project');
    }
  }

  async function handleDeleteProject(id: string) {
    try {
      setError(null);
      await graphqlRequest(DELETE_PROJECT, { id });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete project');
    }
  }

  async function handleCreateTask(e: FormEvent) {
    e.preventDefault();
    if (!selectedProjectId || !taskTitle.trim()) return;
    try {
      setError(null);
      await graphqlRequest<{ createTask: Task }>(CREATE_TASK, {
        input: {
          projectId: selectedProjectId,
          title: taskTitle.trim(),
          priority: taskPriority,
          assignee: taskAssignee.trim() || undefined,
        },
      });
      setTaskTitle('');
      setTaskAssignee('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create task');
    }
  }

  async function handleUpdateTaskStatus(taskId: string, status: TaskStatus) {
    try {
      setError(null);
      await graphqlRequest(UPDATE_TASK, {
        input: { id: taskId, status },
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update task');
    }
  }

  async function handleDeleteTask(taskId: string) {
    try {
      setError(null);
      await graphqlRequest(DELETE_TASK, { id: taskId });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete task');
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <h1>GraphQL Serverless &amp; RDS Control Plane</h1>
          <p className="subtitle">Endpoint: {GRAPHQL_URL}</p>
        </div>
        <div className="status-group">
          <span className={`badge ${health?.status === 'OK' ? 'ok' : 'err'}`}>
            API: {health?.status ?? 'OFFLINE'}
          </span>
          <span className="badge">DB: {health?.database ?? 'UNKNOWN'}</span>
          <button type="button" onClick={() => void loadData()}>
            Refresh
          </button>
        </div>
      </header>

      {error && <div className="error-banner">{error}</div>}

      <div className="layout-grid">
        <aside className="card">
          <h2>Projects ({projects.length})</h2>
          <form className="form-stack" onSubmit={handleCreateProject}>
            <input
              type="text"
              placeholder="New project name"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              required
            />
            <input
              type="text"
              placeholder="Description (optional)"
              value={projectDesc}
              onChange={(e) => setProjectDesc(e.target.value)}
            />
            <div className="form-row">
              <select
                value={projectEnv}
                onChange={(e) => setProjectEnv(e.target.value)}
                style={{ flex: 1 }}
              >
                <option value="development">development</option>
                <option value="staging">staging</option>
                <option value="production">production</option>
              </select>
              <button type="submit" className="primary">
                Add Project
              </button>
            </div>
          </form>

          {loading ? (
            <p className="subtitle">Loading projects...</p>
          ) : (
            <div className="project-list">
              {projects.map((project) => (
                <div
                  key={project.id}
                  className={`project-item ${
                    project.id === selectedProjectId ? 'active' : ''
                  }`}
                  onClick={() => setSelectedProjectId(project.id)}
                >
                  <div>
                    <div className="project-name">{project.name}</div>
                    <div className="project-meta">
                      {project.environment} · {project.tasks?.length ?? 0} tasks
                    </div>
                  </div>
                  <button
                    type="button"
                    className="danger"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDeleteProject(project.id);
                    }}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </aside>

        <main style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <section className="card">
            <h2>
              {selectedProject
                ? `Tasks — ${selectedProject.name}`
                : 'Select or create a project'}
            </h2>

            {selectedProject && (
              <>
                <p className="subtitle" style={{ marginBottom: '14px' }}>
                  {selectedProject.description || 'No description'}
                </p>

                <form className="form-row" onSubmit={handleCreateTask} style={{ marginBottom: '16px' }}>
                  <input
                    type="text"
                    placeholder="New task title"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    style={{ flex: 2, minWidth: '180px' }}
                    required
                  />
                  <input
                    type="text"
                    placeholder="Assignee"
                    value={taskAssignee}
                    onChange={(e) => setTaskAssignee(e.target.value)}
                    style={{ flex: 1, minWidth: '120px' }}
                  />
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                  </select>
                  <button type="submit" className="primary">
                    Add Task
                  </button>
                </form>

                <div className="task-list">
                  {tasks.length === 0 ? (
                    <p className="subtitle">No tasks yet for this project.</p>
                  ) : (
                    tasks.map((task) => (
                      <div key={task.id} className="task-row">
                        <div>
                          <div className="task-title">{task.title}</div>
                          <div className="task-meta">
                            Priority:{' '}
                            <span className={`priority-${task.priority}`}>
                              {task.priority}
                            </span>{' '}
                            · Assignee: {task.assignee ?? 'unassigned'}
                          </div>
                        </div>
                        <div className="task-actions">
                          <select
                            value={task.status}
                            onChange={(e) =>
                              void handleUpdateTaskStatus(
                                task.id,
                                e.target.value as TaskStatus,
                              )
                            }
                          >
                            <option value="TODO">TODO</option>
                            <option value="IN_PROGRESS">IN_PROGRESS</option>
                            <option value="DONE">DONE</option>
                          </select>
                          <button
                            type="button"
                            className="danger"
                            onClick={() => void handleDeleteTask(task.id)}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </section>

          <section className="card">
            <h2>Live Subscription Feed (graphql-ws)</h2>
            {events.length === 0 ? (
              <p className="subtitle">
                Waiting for task mutations (create, update, delete)...
              </p>
            ) : (
              <div className="feed-list">
                {events.map((ev, idx) => (
                  <div key={`${ev.task.id}-${ev.timestamp}-${idx}`} className="feed-item">
                    <span>
                      <strong>{ev.action}</strong> — {ev.task.title} ({ev.task.status})
                    </span>
                    <span className="subtitle">
                      {new Date(ev.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
