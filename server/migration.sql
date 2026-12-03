-- Unanimous: initial schema (see docs/erd.md)
-- Run once against an empty database, e.g.:
--   psql "host=$DB_URL port=$DB_PORT user=$DB_USER dbname=$DB_NAME sslmode=require" -f migration.sql

BEGIN;

-- ---------------------------------------------------------------------------
-- USER: owned by Better Auth. Only the columns shown in the ERD are created
-- here so the app tables can reference it; Better Auth's own migration
-- (npx @better-auth/cli migrate) adds its remaining columns (name, email, ...)
-- and its session/account/verification tables. Column names are camelCase
-- because that is Better Auth's default.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "user" (
    "id"          text        PRIMARY KEY,
    "isAnonymous" boolean     NOT NULL DEFAULT false,
    "createdAt"   timestamp   NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- ROOM
-- ---------------------------------------------------------------------------
CREATE TYPE room_phase AS ENUM ('lobby', 'prompting', 'voting', 'completed');

CREATE TABLE room (
    id            text        PRIMARY KEY DEFAULT gen_random_uuid()::text,
    join_code     text        NOT NULL UNIQUE,
    decision_mode text        NOT NULL CHECK (decision_mode IN ('unanimous', 'majority')),
    phase         room_phase  NOT NULL DEFAULT 'lobby',
    created_at    timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- PARTICIPANT: one per (room, user); exactly one host per room.
-- ---------------------------------------------------------------------------
CREATE TABLE participant (
    id           text        PRIMARY KEY DEFAULT gen_random_uuid()::text,
    room_id      text        NOT NULL REFERENCES room (id) ON DELETE CASCADE,
    user_id      text        NOT NULL REFERENCES "user" ("id"),
    display_name text        NOT NULL,
    role         text        NOT NULL CHECK (role IN ('host', 'guest')),
    created_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (room_id, user_id)
);

-- At most one host per room
CREATE UNIQUE INDEX participant_one_host_per_room
    ON participant (room_id) WHERE role = 'host';

-- "Recent rooms" lookup for a signed-in user
CREATE INDEX participant_user_id_idx ON participant (user_id);

-- ---------------------------------------------------------------------------
-- ROOM_OPTION
-- ---------------------------------------------------------------------------
CREATE TABLE room_option (
    id         text        PRIMARY KEY DEFAULT gen_random_uuid()::text,
    room_id    text        NOT NULL REFERENCES room (id) ON DELETE CASCADE,
    title      text        NOT NULL,
    details    text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX room_option_room_id_idx ON room_option (room_id);

-- ---------------------------------------------------------------------------
-- VOTE: one per participant per option. true = right swipe, false = left.
-- Deleting an option (a Unanimous retry) deletes its votes.
-- ---------------------------------------------------------------------------
CREATE TABLE vote (
    participant_id text        NOT NULL REFERENCES participant (id) ON DELETE CASCADE,
    option_id      text        NOT NULL REFERENCES room_option (id) ON DELETE CASCADE,
    accepted       boolean     NOT NULL,
    created_at     timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (participant_id, option_id)
);

-- Tallying votes per option
CREATE INDEX vote_option_id_idx ON vote (option_id);

-- ---------------------------------------------------------------------------
-- FEEDBACK: keeps its own context, so it survives options being cleared.
-- ---------------------------------------------------------------------------
CREATE TABLE feedback (
    id             text        PRIMARY KEY DEFAULT gen_random_uuid()::text,
    participant_id text        NOT NULL REFERENCES participant (id) ON DELETE CASCADE,
    option_context text        NOT NULL,
    accepted       boolean     NOT NULL,
    reason         text,
    created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX feedback_participant_id_idx ON feedback (participant_id);

COMMIT;
