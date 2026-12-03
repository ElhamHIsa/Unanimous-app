// Runs fn inside a database transaction and returns its result.
// fn receives the transaction's client; pass it as the last argument to model
// functions so their queries are part of the transaction.
const pool = require('./db');

/**
 * @template T
 * @param {(db: import('pg').PoolClient) => Promise<T>} fn
 * @returns {Promise<T>}
 */
async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

module.exports = transaction;
