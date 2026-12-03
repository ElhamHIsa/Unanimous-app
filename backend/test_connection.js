// Quick check that the server can reach the Postgres database configured in .env
// Usage: node test_connection.js
const pool = require('./db');

(async () => {
  try {
    const { rows } = await pool.query(
      'SELECT current_database() AS db, current_user AS "user", version()'
    );
    console.log('Connected to Postgres');
    console.log(rows[0]);
  } catch (err) {
    console.error('Connection failed:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end().catch(() => {});
  }
})();
