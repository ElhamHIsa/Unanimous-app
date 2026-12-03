// "user" table (owned by Better Auth; see docs/erd.md)
const crypto = require('crypto');
/** @type {import('../db').Queryable} */
const pool = require('../db');

// Every function takes an optional last argument `db`: pass a transaction's client
// (see ../transaction.js) to run the query inside that transaction.

const COLUMNS = '"id", "isAnonymous", "createdAt"';

async function create({ id = crypto.randomUUID(), isAnonymous = false } = {}, db = pool) {
  const { rows } = await db.query(
    `INSERT INTO "user" ("id", "isAnonymous") VALUES ($1, $2) RETURNING ${COLUMNS}`,
    [id, isAnonymous]
  );
  return rows[0];
}

async function findById(id, db = pool) {
  const { rows } = await db.query(`SELECT ${COLUMNS} FROM "user" WHERE "id" = $1`, [id]);
  return rows[0] || null;
}

async function findAll(db = pool) {
  const { rows } = await db.query(`SELECT ${COLUMNS} FROM "user" ORDER BY "createdAt"`);
  return rows;
}

// Only isAnonymous is editable; returns null if the user doesn't exist
async function update(id, { isAnonymous }, db = pool) {
  const { rows } = await db.query(
    `UPDATE "user" SET "isAnonymous" = COALESCE($2, "isAnonymous") WHERE "id" = $1 RETURNING ${COLUMNS}`,
    [id, isAnonymous ?? null]
  );
  return rows[0] || null;
}

// Returns true if a row was deleted
async function remove(id, db = pool) {
  const { rowCount } = await db.query(`DELETE FROM "user" WHERE "id" = $1`, [id]);
  return rowCount > 0;
}

module.exports = { create, findById, findAll, update, remove };
