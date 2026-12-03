// Shared Postgres connection pool, configured from .env
require('dotenv').config({ quiet: true });
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_URL,
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  // RDS requires SSL. This skips certificate verification; production should
  // verify against the RDS CA bundle.
  ssl: { rejectUnauthorized: false },
});

module.exports = pool;
