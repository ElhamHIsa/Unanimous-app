// Applies the SQL files in migrations/ that this database hasn't had yet, in name order.
// Usage: npm run migrate
const fs = require('fs');
const path = require('path');
const pool = require('./db');

const DIR = path.join(__dirname, 'migrations');

(async () => {
  const client = await pool.connect();
  try {
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
    const applied = new Set((await client.query('SELECT name FROM schema_migrations')).rows.map(r => r.name));

    // One-time: a database set up before this script existed already has the initial schema.
    if (applied.size === 0) {
      const { rows } = await client.query(`SELECT to_regclass('public.room') IS NOT NULL AS exists`);
      if (rows[0].exists) {
        await client.query(`INSERT INTO schema_migrations (name) VALUES ('001_initial.sql')`);
        applied.add('001_initial.sql');
        console.log('001_initial.sql was already in place');
      }
    }

    const pending = fs.readdirSync(DIR).filter(f => f.endsWith('.sql') && !applied.has(f)).sort();
    for (const name of pending) {
      await client.query(fs.readFileSync(path.join(DIR, name), 'utf8'));
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
      console.log(`Applied ${name}`);
    }
    if (!pending.length) console.log('Nothing to apply: the database is up to date');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Migration failed:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
})();
