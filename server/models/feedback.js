// feedback table (see docs/erd.md)
const pool = require('../db');

const COLUMNS = `id, participant_id AS "participantId", option_context AS "optionContext", accepted, reason, created_at AS "createdAt"`;

// optionContext describes what was swiped (e.g. "restaurant"), so feedback survives options being cleared
async function create({ participantId, optionContext, accepted, reason = null }) {
  const { rows } = await pool.query(
    `INSERT INTO feedback (participant_id, option_context, accepted, reason) VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
    [participantId, optionContext, accepted, reason]
  );
  return rows[0];
}

async function findById(id) {
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM feedback WHERE id = $1`, [id]);
  return rows[0] || null;
}

async function findByParticipant(participantId) {
  const { rows } = await pool.query(
    `SELECT ${COLUMNS} FROM feedback WHERE participant_id = $1 ORDER BY created_at`,
    [participantId]
  );
  return rows;
}

// All feedback given in a room (for the host's anonymous summary)
async function findByRoom(roomId) {
  const { rows } = await pool.query(
    `SELECT f.id, f.participant_id AS "participantId", f.option_context AS "optionContext",
            f.accepted, f.reason, f.created_at AS "createdAt"
     FROM feedback f JOIN participant p ON p.id = f.participant_id
     WHERE p.room_id = $1 ORDER BY f.created_at`,
    [roomId]
  );
  return rows;
}

// Fields left undefined keep their current value; returns null if the feedback doesn't exist
async function update(id, { optionContext, accepted, reason }) {
  const { rows } = await pool.query(
    `UPDATE feedback SET
       option_context = COALESCE($2, option_context),
       accepted = COALESCE($3, accepted),
       reason = COALESCE($4, reason)
     WHERE id = $1 RETURNING ${COLUMNS}`,
    [id, optionContext ?? null, accepted ?? null, reason ?? null]
  );
  return rows[0] || null;
}

async function remove(id) {
  const { rowCount } = await pool.query(`DELETE FROM feedback WHERE id = $1`, [id]);
  return rowCount > 0;
}

module.exports = { create, findById, findByParticipant, findByRoom, update, remove };
