// room table (see docs/erd.md)
const pool = require('../db');

const COLUMNS = `id, join_code AS "joinCode", decision_mode AS "decisionMode", phase, created_at AS "createdAt"`;

// decisionMode: 'unanimous' | 'majority'; phase defaults to 'lobby'
async function create({ joinCode, decisionMode, phase = 'lobby' }) {
  const { rows } = await pool.query(
    `INSERT INTO room (join_code, decision_mode, phase) VALUES ($1, $2, $3) RETURNING ${COLUMNS}`,
    [joinCode, decisionMode, phase]
  );
  return rows[0];
}

async function findById(id) {
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM room WHERE id = $1`, [id]);
  return rows[0] || null;
}

async function findByJoinCode(joinCode) {
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM room WHERE join_code = $1`, [joinCode]);
  return rows[0] || null;
}

async function findAll() {
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM room ORDER BY created_at`);
  return rows;
}

// Fields left undefined keep their current value; returns null if the room doesn't exist
async function update(id, { joinCode, decisionMode, phase }) {
  const { rows } = await pool.query(
    `UPDATE room SET
       join_code = COALESCE($2, join_code),
       decision_mode = COALESCE($3, decision_mode),
       phase = COALESCE($4::room_phase, phase)
     WHERE id = $1 RETURNING ${COLUMNS}`,
    [id, joinCode ?? null, decisionMode ?? null, phase ?? null]
  );
  return rows[0] || null;
}

// Also deletes the room's participants, options, votes and feedback (ON DELETE CASCADE)
async function remove(id) {
  const { rowCount } = await pool.query(`DELETE FROM room WHERE id = $1`, [id]);
  return rowCount > 0;
}

module.exports = { create, findById, findByJoinCode, findAll, update, remove };
