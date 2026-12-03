// Quick check that the server can reach the Postgres database configured in .env
// Usage: node test_connection.js
require('dotenv').config({ quiet: true });
const { Client } = require('pg');

const client = new Client({
  host: process.env.DB_URL,
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  // RDS requires SSL. This skips certificate verification, which is fine for a
  // connectivity test; production code should verify with the RDS CA bundle.
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 10000,
});

(async () => {
  try {
    await client.connect();
    const { rows } = await client.query(
      'SELECT current_database() AS db, current_user AS "user", version()'
    );
    console.log('Connected to Postgres');
    console.log(rows[0]);
  } catch (err) {
    console.error('Connection failed:', err.message);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
})();
