// participant table (see docs/erd.md)
const pool = require('../db');

const COLUMNS = `id, room_id AS "roomId", user_id AS "userId", display_name AS "displayName", role, created_at AS "createdAt"`;

// role: 'host' | 'guest'. Fails if the user is already in the room, or if the room already has a host.
async function create({ roomId, userId, displayName, role = 'guest' }) {
  const { rows } = await pool.query(
    `INSERT INTO participant (room_id, user_id, display_name, role) VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
    [roomId, userId, displayName, role]
  );
  return rows[0];
}

async function findById(id) {
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM participant WHERE id = $1`, [id]);
  return rows[0] || null;
}

// The participant a user has in a given room, if any
async function findByRoomAndUser(roomId, userId) {
  const { rows } = await pool.query(
    `SELECT ${COLUMNS} FROM participant WHERE room_id = $1 AND user_id = $2`,
    [roomId, userId]
  );
  return rows[0] || null;
}

async function findByRoom(roomId) {
  const { rows } = await pool.query(
    `SELECT ${COLUMNS} FROM participant WHERE room_id = $1 ORDER BY created_at`,
    [roomId]
  );
  return rows;
}

// A user's participations, newest first (for "recent rooms")
async function findByUser(userId) {
  const { rows } = await pool.query(
    `SELECT ${COLUMNS} FROM participant WHERE user_id = $1 ORDER BY created_at DESC`,
    [userId]
  );
  return rows;
}

// Fields left undefined keep their current value; returns null if the participant doesn't exist
async function update(id, { displayName, role }) {
  const { rows } = await pool.query(
    `UPDATE participant SET
       display_name = COALESCE($2, display_name),
       role = COALESCE($3, role)
     WHERE id = $1 RETURNING ${COLUMNS}`,
    [id, displayName ?? null, role ?? null]
  );
  return rows[0] || null;
}

// Also deletes the participant's votes and feedback (ON DELETE CASCADE)
async function remove(id) {
  const { rowCount } = await pool.query(`DELETE FROM participant WHERE id = $1`, [id]);
  return rowCount > 0;
}

module.exports = { create, findById, findByRoomAndUser, findByRoom, findByUser, update, remove };
