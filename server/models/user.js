// "user" table (owned by Better Auth; see docs/erd.md)
const crypto = require('crypto');
const pool = require('../db');

const COLUMNS = '"id", "isAnonymous", "createdAt"';

async function create({ id = crypto.randomUUID(), isAnonymous = false } = {}) {
  const { rows } = await pool.query(
    `INSERT INTO "user" ("id", "isAnonymous") VALUES ($1, $2) RETURNING ${COLUMNS}`,
    [id, isAnonymous]
  );
  return rows[0];
}

async function findById(id) {
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM "user" WHERE "id" = $1`, [id]);
  return rows[0] || null;
}

async function findAll() {
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM "user" ORDER BY "createdAt"`);
  return rows;
}

// Only isAnonymous is editable; returns null if the user doesn't exist
async function update(id, { isAnonymous }) {
  const { rows } = await pool.query(
    `UPDATE "user" SET "isAnonymous" = COALESCE($2, "isAnonymous") WHERE "id" = $1 RETURNING ${COLUMNS}`,
    [id, isAnonymous ?? null]
  );
  return rows[0] || null;
}

// Returns true if a row was deleted
async function remove(id) {
  const { rowCount } = await pool.query(`DELETE FROM "user" WHERE "id" = $1`, [id]);
  return rowCount > 0;
}

module.exports = { create, findById, findAll, update, remove };
