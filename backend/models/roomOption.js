// room_option table (see docs/erd.md)
/** @type {import('../db').Queryable} */
const pool = require('../db');

// Every function takes an optional last argument `db`: pass a transaction's client
// (see ../transaction.js) to run the query inside that transaction.

const COLUMNS = `id, room_id AS "roomId", title, details, published, position, created_at AS "createdAt"`;

// published: false = the host's private draft, true = visible to everyone.
// position: sort order within the room.
/** @param {{ roomId: string, title: string, details?: string | null, published?: boolean, position?: number }} option */
async function create({ roomId, title, details = null, published = false, position = 0 }, db = pool) {
  const { rows } = await db.query(
    `INSERT INTO room_option (room_id, title, details, published, position)
     VALUES ($1, $2, $3, $4, $5) RETURNING ${COLUMNS}`,
    [roomId, title, details, published, position]
  );
  return rows[0];
}

async function findById(id, db = pool) {
  const { rows } = await db.query(`SELECT ${COLUMNS} FROM room_option WHERE id = $1`, [id]);
  return rows[0] || null;
}

async function findByRoom(roomId, db = pool) {
  const { rows } = await db.query(
    `SELECT ${COLUMNS} FROM room_option WHERE room_id = $1 ORDER BY position, created_at`,
    [roomId]
  );
  return rows;
}

// Fields left undefined keep their current value; returns null if the option doesn't exist
async function update(id, { title, details, published, position }, db = pool) {
  const { rows } = await db.query(
    `UPDATE room_option SET
       title = COALESCE($2, title),
       details = COALESCE($3, details),
       published = COALESCE($4, published),
       position = COALESCE($5, position)
     WHERE id = $1 RETURNING ${COLUMNS}`,
    [id, title ?? null, details ?? null, published ?? null, position ?? null]
  );
  return rows[0] || null;
}

// Also deletes the option's votes (ON DELETE CASCADE)
async function remove(id, db = pool) {
  const { rowCount } = await db.query(`DELETE FROM room_option WHERE id = $1`, [id]);
  return rowCount > 0;
}

// Clears all of a room's options and their votes (Unanimous retry); returns how many were deleted
async function removeByRoom(roomId, db = pool) {
  const { rowCount } = await db.query(`DELETE FROM room_option WHERE room_id = $1`, [roomId]);
  return rowCount;
}

// Makes all of a room's draft options visible to everyone; returns how many were published
async function publishByRoom(roomId, db = pool) {
  const { rowCount } = await db.query(
    `UPDATE room_option SET published = true WHERE room_id = $1 AND NOT published`,
    [roomId]
  );
  return rowCount;
}

module.exports = { create, findById, findByRoom, update, remove, removeByRoom, publishByRoom };
