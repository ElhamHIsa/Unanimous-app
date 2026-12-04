import pg from 'pg';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });

export async function initializeDatabase() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS guests (id uuid PRIMARY KEY, token_hash text NOT NULL UNIQUE);
    CREATE TABLE IF NOT EXISTS rooms (id uuid PRIMARY KEY, code text NOT NULL UNIQUE, state jsonb NOT NULL);
  `);
}

export async function checkReadiness() {
  await db.query('SELECT 1');
}
