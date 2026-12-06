
import fs from 'node:fs/promises';
import { Pool } from 'pg';
import {
  SecretsManagerClient,
  GetSecretValueCommand
} from '@aws-sdk/client-secrets-manager';

const region = process.env.AWS_REGION || 'ap-south-1';

const secretArn = process.env.DB_SECRET_ARN ||
  'arn:aws:secretsmanager:ap-south-1:782077129823:secret:rds!db-727149c2-9696-4955-88cf-71c406149b25-nhjPMr';

const client = new SecretsManagerClient({ region });

const response = await client.send(
  new GetSecretValueCommand({ SecretId: secretArn })
);

if (!response.SecretString) {
  throw new Error('RDS secret is empty');
}

const secret = JSON.parse(response.SecretString);

const sql = await fs.readFile(
  new URL('./schema.sql', import.meta.url),
  'utf8'
);

const host = secret.host || process.env.DB_HOST;
const port = Number(secret.port || process.env.DB_PORT || 5432);
const database = secret.dbname || process.env.DB_NAME || 'postgres';
const user = secret.username || process.env.DB_USER;
const password = secret.password;

if (!host || !user || !password) {
  throw new Error('Missing database connection configuration');
}

console.log(`Connecting to RDS host: ${host}`);

const pool = new Pool({
  host,
  port,
  database,
  user,
  password,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 10000
});

try {
  await pool.query(sql);
  console.log('Migration completed successfully');
} finally {
  await pool.end();
}
