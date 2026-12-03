// guest_session table: guests' bearer tokens, stored hashed (never the token itself)
/** @type {import('../db').Queryable} */
const pool = require('../db');

// Every function takes an optional last argument `db`: pass a transaction's client
// (see ../transaction.js) to run the query inside that transaction.

async function create({ tokenHash, userId }, db = pool) {
  await db.query(`INSERT INTO guest_session (token_hash, user_id) VALUES ($1, $2)`, [tokenHash, userId]);
}

// The id of the user a token belongs to, or null
async function findUserId(tokenHash, db = pool) {
  const { rows } = await db.query(`SELECT user_id FROM guest_session WHERE token_hash = $1`, [tokenHash]);
  return rows[0]?.user_id ?? null;
}

module.exports = { create, findUserId };
