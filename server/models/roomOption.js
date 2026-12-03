// room_option table (see docs/erd.md)
const pool = require('../db');

const COLUMNS = `id, room_id AS "roomId", title, details, created_at AS "createdAt"`;

async function create({ roomId, title, details = null }) {
  const { rows } = await pool.query(
    `INSERT INTO room_option (room_id, title, details) VALUES ($1, $2, $3) RETURNING ${COLUMNS}`,
    [roomId, title, details]
  );
  return rows[0];
}

async function findById(id) {
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM room_option WHERE id = $1`, [id]);
  return rows[0] || null;
}

async function findByRoom(roomId) {
  const { rows } = await pool.query(
    `SELECT ${COLUMNS} FROM room_option WHERE room_id = $1 ORDER BY created_at`,
    [roomId]
  );
  return rows;
}

// Fields left undefined keep their current value; returns null if the option doesn't exist
async function update(id, { title, details }) {
  const { rows } = await pool.query(
    `UPDATE room_option SET
       title = COALESCE($2, title),
       details = COALESCE($3, details)
     WHERE id = $1 RETURNING ${COLUMNS}`,
    [id, title ?? null, details ?? null]
  );
  return rows[0] || null;
}

// Also deletes the option's votes (ON DELETE CASCADE)
async function remove(id) {
  const { rowCount } = await pool.query(`DELETE FROM room_option WHERE id = $1`, [id]);
  return rowCount > 0;
}

// Clears all of a room's options and their votes (Unanimous retry); returns how many were deleted
async function removeByRoom(roomId) {
  const { rowCount } = await pool.query(`DELETE FROM room_option WHERE room_id = $1`, [roomId]);
  return rowCount;
}

module.exports = { create, findById, findByRoom, update, remove, removeByRoom };
