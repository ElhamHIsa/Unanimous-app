// room_prompt table: the host's conversation with the planning assistant in the current round
/** @type {import('../db').Queryable} */
const pool = require('../db');

// Every function takes an optional last argument `db`: pass a transaction's client
// (see ../transaction.js) to run the query inside that transaction.

const COLUMNS = `id, room_id AS "roomId", text, reply, created_at AS "createdAt"`;

async function create({ roomId, text, reply }, db = pool) {
  const { rows } = await db.query(
    `INSERT INTO room_prompt (room_id, text, reply) VALUES ($1, $2, $3) RETURNING ${COLUMNS}`,
    [roomId, text, reply]
  );
  return rows[0];
}

async function findByRoom(roomId, db = pool) {
  const { rows } = await db.query(
    `SELECT ${COLUMNS} FROM room_prompt WHERE room_id = $1 ORDER BY created_at`,
    [roomId]
  );
  return rows;
}

// Clears a room's conversation (when a new round starts); returns how many were deleted
async function removeByRoom(roomId, db = pool) {
  const { rowCount } = await db.query(`DELETE FROM room_prompt WHERE room_id = $1`, [roomId]);
  return rowCount;
}

module.exports = { create, findByRoom, removeByRoom };
