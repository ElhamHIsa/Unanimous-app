// Shared Postgres connection pool, configured from .env
// Use either DATABASE_URL (e.g. on Render) or the separate DB_* settings (e.g. RDS).
require('dotenv').config({ quiet: true });
const { Pool } = require('pg');

if (!process.env.DATABASE_URL && !process.env.DB_URL) {
  throw new Error('Database settings missing: set DATABASE_URL, or DB_URL and the other DB_* variables');
}

const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : new Pool({
      host: process.env.DB_URL,
      port: Number(process.env.DB_PORT) || 5432,
      user: process.env.DB_USER,
      password: process.env.DB_PASS,
      database: process.env.DB_NAME,
      // RDS requires SSL. This skips certificate verification; production should
      // verify against the RDS CA bundle.
      ssl: { rejectUnauthorized: false },
    });

/**
 * Anything that can run a query: the pool, or a transaction's client.
 * @typedef {Pick<import('pg').Pool, 'query'>} Queryable
 */

module.exports = pool;
