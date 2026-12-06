export const typeDefs = `#graphql
  enum TaskStatus {
    TODO
    IN_PROGRESS
    DONE
  }

  enum TaskPriority {
    LOW
    MEDIUM
    HIGH
  }

  type Project {
    id: ID!
    name: String!
    description: String!
    environment: String!
    tasks: [Task!]!
    createdAt: String!
    updatedAt: String!
  }

  type Task {
    id: ID!
    projectId: ID!
    title: String!
    status: TaskStatus!
    priority: TaskPriority!
    assignee: String
    createdAt: String!
    updatedAt: String!
  }

  type HealthStatus {
    status: String!
    database: String!
    timestamp: String!
    uptimeSeconds: Int!
  }

  type TaskEvent {
    action: String!
    task: Task!
    timestamp: String!
  }

  input CreateProjectInput {
    name: String!
    description: String
    environment: String
  }

  input CreateTaskInput {
    projectId: ID!
    title: String!
    priority: TaskPriority
    assignee: String
  }

  input UpdateTaskInput {
    id: ID!
    title: String
    status: TaskStatus
    priority: TaskPriority
    assignee: String
  }

  type Query {
    health: HealthStatus!
    projects: [Project!]!
    project(id: ID!): Project
    tasks(projectId: ID): [Task!]!
  }

  type Mutation {
    createProject(input: CreateProjectInput!): Project!
    deleteProject(id: ID!): Boolean!
    createTask(input: CreateTaskInput!): Task!
    updateTask(input: UpdateTaskInput!): Task
    deleteTask(id: ID!): Boolean!
  }

  type Subscription {
    taskChanged(projectId: ID): TaskEvent!
  }
`;
