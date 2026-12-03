// vote table (see docs/erd.md). A vote is identified by (participantId, optionId).
/** @type {import('../db').Queryable} */
const pool = require('../db');

// Every function takes an optional last argument `db`: pass a transaction's client
// (see ../transaction.js) to run the query inside that transaction.

const COLUMNS = `participant_id AS "participantId", option_id AS "optionId", accepted, created_at AS "createdAt"`;

// accepted: true = right swipe, false = left swipe. Fails if the participant already voted on the option.
async function create({ participantId, optionId, accepted }, db = pool) {
  const { rows } = await db.query(
    `INSERT INTO vote (participant_id, option_id, accepted) VALUES ($1, $2, $3) RETURNING ${COLUMNS}`,
    [participantId, optionId, accepted]
  );
  return rows[0];
}

async function find(participantId, optionId, db = pool) {
  const { rows } = await db.query(
    `SELECT ${COLUMNS} FROM vote WHERE participant_id = $1 AND option_id = $2`,
    [participantId, optionId]
  );
  return rows[0] || null;
}

async function findByParticipant(participantId, db = pool) {
  const { rows } = await db.query(
    `SELECT ${COLUMNS} FROM vote WHERE participant_id = $1 ORDER BY created_at`,
    [participantId]
  );
  return rows;
}

async function findByOption(optionId, db = pool) {
  const { rows } = await db.query(
    `SELECT ${COLUMNS} FROM vote WHERE option_id = $1 ORDER BY created_at`,
    [optionId]
  );
  return rows;
}

// Every vote on a room's options
async function findByRoom(roomId, db = pool) {
  const { rows } = await db.query(
    `SELECT v.participant_id AS "participantId", v.option_id AS "optionId", v.accepted, v.created_at AS "createdAt"
     FROM vote v JOIN room_option o ON o.id = v.option_id
     WHERE o.room_id = $1 ORDER BY v.created_at`,
    [roomId]
  );
  return rows;
}

// Returns null if the vote doesn't exist
async function update(participantId, optionId, { accepted }, db = pool) {
  const { rows } = await db.query(
    `UPDATE vote SET accepted = $3 WHERE participant_id = $1 AND option_id = $2 RETURNING ${COLUMNS}`,
    [participantId, optionId, accepted]
  );
  return rows[0] || null;
}

async function remove(participantId, optionId, db = pool) {
  const { rowCount } = await db.query(
    `DELETE FROM vote WHERE participant_id = $1 AND option_id = $2`,
    [participantId, optionId]
  );
  return rowCount > 0;
}

module.exports = { create, find, findByParticipant, findByOption, findByRoom, update, remove };
