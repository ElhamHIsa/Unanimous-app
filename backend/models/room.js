// room table (see docs/erd.md)
/** @type {import('../db').Queryable} */
const pool = require('../db');

// Every function takes an optional last argument `db`: pass a transaction's client
// (see ../transaction.js) to run the query inside that transaction.

const COLUMNS = `id, join_code AS "joinCode", decision_mode AS "decisionMode", phase, round, created_at AS "createdAt"`;

// decisionMode: 'unanimous' | 'majority'; phase defaults to 'lobby'
async function create({ joinCode, decisionMode, phase = 'lobby' }, db = pool) {
  const { rows } = await db.query(
    `INSERT INTO room (join_code, decision_mode, phase) VALUES ($1, $2, $3) RETURNING ${COLUMNS}`,
    [joinCode, decisionMode, phase]
  );
  return rows[0];
}

async function findById(id, db = pool) {
  const { rows } = await db.query(`SELECT ${COLUMNS} FROM room WHERE id = $1`, [id]);
  return rows[0] || null;
}

async function findByJoinCode(joinCode, db = pool) {
  const { rows } = await db.query(`SELECT ${COLUMNS} FROM room WHERE join_code = $1`, [joinCode]);
  return rows[0] || null;
}

// Like findById / findByJoinCode, but lock the room row until the transaction ends, so
// changes to one room happen one at a time. Call these inside a transaction.
async function lockById(id, db = pool) {
  const { rows } = await db.query(`SELECT ${COLUMNS} FROM room WHERE id = $1 FOR UPDATE`, [id]);
  return rows[0] || null;
}

async function lockByJoinCode(joinCode, db = pool) {
  const { rows } = await db.query(`SELECT ${COLUMNS} FROM room WHERE join_code = $1 FOR UPDATE`, [joinCode]);
  return rows[0] || null;
}

async function findAll(db = pool) {
  const { rows } = await db.query(`SELECT ${COLUMNS} FROM room ORDER BY created_at`);
  return rows;
}

// Fields left undefined keep their current value; returns null if the room doesn't exist
/**
 * @param {string} id
 * @param {{ joinCode?: string, decisionMode?: string, phase?: string, round?: number }} fields
 */
async function update(id, { joinCode, decisionMode, phase, round }, db = pool) {
  const { rows } = await db.query(
    `UPDATE room SET
       join_code = COALESCE($2, join_code),
       decision_mode = COALESCE($3, decision_mode),
       phase = COALESCE($4::room_phase, phase),
       round = COALESCE($5, round)
     WHERE id = $1 RETURNING ${COLUMNS}`,
    [id, joinCode ?? null, decisionMode ?? null, phase ?? null, round ?? null]
  );
  return rows[0] || null;
}

// Also deletes the room's participants, options, votes and feedback (ON DELETE CASCADE)
async function remove(id, db = pool) {
  const { rowCount } = await db.query(`DELETE FROM room WHERE id = $1`, [id]);
  return rowCount > 0;
}

module.exports = { create, findById, findByJoinCode, lockById, lockByJoinCode, findAll, update, remove };
