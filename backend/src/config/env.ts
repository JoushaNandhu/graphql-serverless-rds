import dotenv from 'dotenv';

dotenv.config();

export interface AppConfig {
  port: number;
  nodeEnv: string;
  corsOrigin: string;
  useInMemoryDb: boolean;
  db: {
    host: string;
    port: number;
    database: string;
    user: string;
    password: string;
    ssl: boolean;
    secretArn?: string;
  };
  awsRegion: string;
  graphqlInternalUrl: string;
}

export const config: AppConfig = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  corsOrigin: process.env.CORS_ORIGIN ?? '*',
  useInMemoryDb: process.env.USE_IN_MEMORY_DB === 'true',
  db: {
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5432),
    database: process.env.DB_NAME ?? 'graphql_app',
    user: process.env.DB_USER ?? 'postgres',
    password: process.env.DB_PASSWORD ?? 'postgres',
    ssl: process.env.DB_SSL === 'true',
    secretArn: process.env.DB_SECRET_ARN,
  },
  awsRegion: process.env.AWS_REGION ?? 'ap-south-1',
  graphqlInternalUrl: process.env.GRAPHQL_INTERNAL_URL ?? 'http://localhost:4000/graphql',
};
