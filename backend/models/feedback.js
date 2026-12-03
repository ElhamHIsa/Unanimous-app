// feedback table (see docs/erd.md)
/** @type {import('../db').Queryable} */
const pool = require('../db');

// Every function takes an optional last argument `db`: pass a transaction's client
// (see ../transaction.js) to run the query inside that transaction.

const COLUMNS = `id, participant_id AS "participantId", option_context AS "optionContext", accepted, reason, round, created_at AS "createdAt"`;

// optionContext describes what was swiped (e.g. "restaurant"), so feedback survives options being cleared
// round: the room's round when the feedback was given
/** @param {{ participantId: string, optionContext: string, accepted: boolean, reason?: string | null, round?: number }} feedback */
async function create({ participantId, optionContext, accepted, reason = null, round = 1 }, db = pool) {
  const { rows } = await db.query(
    `INSERT INTO feedback (participant_id, option_context, accepted, reason, round)
     VALUES ($1, $2, $3, $4, $5) RETURNING ${COLUMNS}`,
    [participantId, optionContext, accepted, reason, round]
  );
  return rows[0];
}

async function findById(id, db = pool) {
  const { rows } = await db.query(`SELECT ${COLUMNS} FROM feedback WHERE id = $1`, [id]);
  return rows[0] || null;
}

async function findByParticipant(participantId, db = pool) {
  const { rows } = await db.query(
    `SELECT ${COLUMNS} FROM feedback WHERE participant_id = $1 ORDER BY created_at`,
    [participantId]
  );
  return rows;
}

// All feedback given in a room (for the host's anonymous summary)
async function findByRoom(roomId, db = pool) {
  const { rows } = await db.query(
    `SELECT f.id, f.participant_id AS "participantId", f.option_context AS "optionContext",
            f.accepted, f.reason, f.round, f.created_at AS "createdAt"
     FROM feedback f JOIN participant p ON p.id = f.participant_id
     WHERE p.room_id = $1 ORDER BY f.created_at`,
    [roomId]
  );
  return rows;
}

// How many accept and reject reasons a room got in one round (for the host's anonymous summary)
async function countByRoomAndRound(roomId, round, db = pool) {
  const { rows } = await db.query(
    `SELECT count(*) FILTER (WHERE f.accepted)::int AS accepted,
            count(*) FILTER (WHERE NOT f.accepted)::int AS rejected
     FROM feedback f JOIN participant p ON p.id = f.participant_id
     WHERE p.room_id = $1 AND f.round = $2`,
    [roomId, round]
  );
  return rows[0];
}

// Fields left undefined keep their current value; returns null if the feedback doesn't exist
async function update(id, { optionContext, accepted, reason }, db = pool) {
  const { rows } = await db.query(
    `UPDATE feedback SET
       option_context = COALESCE($2, option_context),
       accepted = COALESCE($3, accepted),
       reason = COALESCE($4, reason)
     WHERE id = $1 RETURNING ${COLUMNS}`,
    [id, optionContext ?? null, accepted ?? null, reason ?? null]
  );
  return rows[0] || null;
}

async function remove(id, db = pool) {
  const { rowCount } = await db.query(`DELETE FROM feedback WHERE id = $1`, [id]);
  return rowCount > 0;
}

module.exports = { create, findById, findByParticipant, findByRoom, countByRoomAndRound, update, remove };
