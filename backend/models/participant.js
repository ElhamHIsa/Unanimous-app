// participant table (see docs/erd.md)
/** @type {import('../db').Queryable} */
const pool = require('../db');

// Every function takes an optional last argument `db`: pass a transaction's client
// (see ../transaction.js) to run the query inside that transaction.

const COLUMNS = `id, room_id AS "roomId", user_id AS "userId", display_name AS "displayName", role, created_at AS "createdAt"`;

// role: 'host' | 'guest'. Fails if the user is already in the room, or if the room already has a host.
async function create({ roomId, userId, displayName, role = 'guest' }, db = pool) {
  const { rows } = await db.query(
    `INSERT INTO participant (room_id, user_id, display_name, role) VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
    [roomId, userId, displayName, role]
  );
  return rows[0];
}

async function findById(id, db = pool) {
  const { rows } = await db.query(`SELECT ${COLUMNS} FROM participant WHERE id = $1`, [id]);
  return rows[0] || null;
}

// The participant a user has in a given room, if any
async function findByRoomAndUser(roomId, userId, db = pool) {
  const { rows } = await db.query(
    `SELECT ${COLUMNS} FROM participant WHERE room_id = $1 AND user_id = $2`,
    [roomId, userId]
  );
  return rows[0] || null;
}

async function findByRoom(roomId, db = pool) {
  const { rows } = await db.query(
    `SELECT ${COLUMNS} FROM participant WHERE room_id = $1 ORDER BY created_at`,
    [roomId]
  );
  return rows;
}

// A user's participations, newest first (for "recent rooms")
async function findByUser(userId, db = pool) {
  const { rows } = await db.query(
    `SELECT ${COLUMNS} FROM participant WHERE user_id = $1 ORDER BY created_at DESC`,
    [userId]
  );
  return rows;
}

// Fields left undefined keep their current value; returns null if the participant doesn't exist
async function update(id, { displayName, role }, db = pool) {
  const { rows } = await db.query(
    `UPDATE participant SET
       display_name = COALESCE($2, display_name),
       role = COALESCE($3, role)
     WHERE id = $1 RETURNING ${COLUMNS}`,
    [id, displayName ?? null, role ?? null]
  );
  return rows[0] || null;
}

// Also deletes the participant's votes and feedback (ON DELETE CASCADE)
async function remove(id, db = pool) {
  const { rowCount } = await db.query(`DELETE FROM participant WHERE id = $1`, [id]);
  return rowCount > 0;
}

module.exports = { create, findById, findByRoomAndUser, findByRoom, findByUser, update, remove };
