export const GET_INITIAL_DATA = `
  query GetInitialData {
    health {
      status
      database
      timestamp
      uptimeSeconds
    }
    projects {
      id
      name
      description
      environment
      createdAt
      updatedAt
      tasks {
        id
        projectId
        title
        status
        priority
        assignee
        createdAt
        updatedAt
      }
    }
  }
`;

export const CREATE_PROJECT = `
  mutation CreateProject($input: CreateProjectInput!) {
    createProject(input: $input) {
      id
      name
      description
      environment
      createdAt
      updatedAt
    }
  }
`;

export const DELETE_PROJECT = `
  mutation DeleteProject($id: ID!) {
    deleteProject(id: $id)
  }
`;

export const CREATE_TASK = `
  mutation CreateTask($input: CreateTaskInput!) {
    createTask(input: $input) {
      id
      projectId
      title
      status
      priority
      assignee
      createdAt
      updatedAt
    }
  }
`;

export const UPDATE_TASK = `
  mutation UpdateTask($input: UpdateTaskInput!) {
    updateTask(input: $input) {
      id
      projectId
      title
      status
      priority
      assignee
      createdAt
      updatedAt
    }
  }
`;

export const DELETE_TASK = `
  mutation DeleteTask($id: ID!) {
    deleteTask(id: $id)
  }
`;

export const TASK_CHANGED_SUBSCRIPTION = `
  subscription OnTaskChanged {
    taskChanged {
      action
      timestamp
      task {
        id
        projectId
        title
        status
        priority
        assignee
        createdAt
        updatedAt
      }
    }
  }
`;
