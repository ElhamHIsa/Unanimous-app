-- Unanimous: what the room flow needs on top of the initial schema
-- (guest tokens, rounds, draft options, the host's prompt conversation, cancelling).
-- Applied by:
--   npm run migrate

BEGIN;

-- ---------------------------------------------------------------------------
-- ROOM: the host can cancel a room, and a Unanimous room with no agreement
-- starts another round.
-- ---------------------------------------------------------------------------
ALTER TYPE room_phase ADD VALUE IF NOT EXISTS 'cancelled';
ALTER TABLE room ADD COLUMN round integer NOT NULL DEFAULT 1 CHECK (round >= 1);

-- ---------------------------------------------------------------------------
-- GUEST_SESSION: bearer tokens for guests, stored hashed. Stands in for Better
-- Auth's session table until Better Auth is wired in.
-- ---------------------------------------------------------------------------
CREATE TABLE guest_session (
    token_hash text        PRIMARY KEY,
    user_id    text        NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX guest_session_user_id_idx ON guest_session (user_id);

-- ---------------------------------------------------------------------------
-- ROOM_OPTION: options start as the host's private draft (published = false)
-- and become visible to everyone when the host publishes them. position keeps
-- them in the order they were suggested.
-- ---------------------------------------------------------------------------
ALTER TABLE room_option ADD COLUMN published boolean NOT NULL DEFAULT false;
ALTER TABLE room_option ADD COLUMN position  integer NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------------------
-- FEEDBACK: the round it was given in, for the host's retry summary.
-- ---------------------------------------------------------------------------
ALTER TABLE feedback ADD COLUMN round integer NOT NULL DEFAULT 1 CHECK (round >= 1);

-- ---------------------------------------------------------------------------
-- ROOM_PROMPT: the host's conversation with the planning assistant in the
-- current round (cleared when a new round starts).
-- ---------------------------------------------------------------------------
CREATE TABLE room_prompt (
    id         text        PRIMARY KEY DEFAULT gen_random_uuid()::text,
    room_id    text        NOT NULL REFERENCES room (id) ON DELETE CASCADE,
    text       text        NOT NULL,
    reply      text        NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX room_prompt_room_id_idx ON room_prompt (room_id);

COMMIT;
