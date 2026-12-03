// The room flow: create, join, start, prompt, publish, vote, tally, retry and cancel.
// State lives in the data-model tables (see ../models). Every change runs in one
// transaction that first locks the room's row, so changes to a room happen one at a time.
import { randomBytes } from 'node:crypto';
import type { PoolClient } from 'pg';
import transaction from '../transaction.js';
import errors from '../middleware/errors.js';
import Rooms from '../models/room.js';
import Participants from '../models/participant.js';
import Options from '../models/roomOption.js';
import Prompts from '../models/roomPrompt.js';
import Votes from '../models/vote.js';
import Feedback from '../models/feedback.js';

export const HttpError = errors.HttpError;

export function text(value: unknown, field: string, limit: number) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > limit)
    throw new HttpError(400, `Expected ${field} (1-${limit} characters)`);
  return value.trim();
}

type Option = { id: string; title: string; details: string };
type Phase = 'lobby' | 'prompting' | 'voting' | 'completed' | 'cancelled';
type Seat = { id: string; displayName: string; role: 'host' | 'guest'; participantId: string };
// One room's full state, assembled from its rows. `id` in the roster and `user` in votes are user ids.
export type Room = {
  id: string; code: string; decisionMode: 'majority' | 'unanimous'; phase: Phase; round: number;
  roster: Seat[];
  conversation: { text: string; reply: string }[]; draft: Option[]; options: Option[];
  votes: { user: string; option: string; accepted: boolean }[];
  retrySummary: string | null; winners: string[];
};
type RoomRow = { id: string; joinCode: string; decisionMode: Room['decisionMode']; phase: Phase; round: number };
type Db = PoolClient | undefined;

// Majority: every option tied for the most accepts. Unanimous: every option everyone accepted.
function tally(room: Pick<Room, 'decisionMode' | 'roster' | 'options' | 'votes'>) {
  const counts = room.options.map(o => room.votes.filter(v => v.option === o.id && v.accepted).length);
  const target = room.decisionMode === 'unanimous' ? room.roster.length : Math.max(...counts);
  return room.options.filter((_, i) => counts[i] === target).map(o => o.id);
}

async function load(row: RoomRow, db?: Db): Promise<Room> {
  const participants: any[] = await Participants.findByRoom(row.id, db);
  const allOptions: any[] = await Options.findByRoom(row.id, db);
  const prompts: any[] = await Prompts.findByRoom(row.id, db);
  const votes: any[] = await Votes.findByRoom(row.id, db);
  const userOf = new Map<string, string>(participants.map(p => [p.id, p.userId]));
  const option = ({ id, title, details }: any): Option => ({ id, title, details });
  const room: Room = {
    id: row.id, code: row.joinCode, decisionMode: row.decisionMode, phase: row.phase, round: row.round,
    roster: participants.map(p => ({ id: p.userId, displayName: p.displayName, role: p.role, participantId: p.id })),
    conversation: prompts.map(({ text, reply }) => ({ text, reply })),
    draft: allOptions.filter(o => !o.published).map(option),
    options: allOptions.filter(o => o.published).map(option),
    votes: votes.map(v => ({ user: userOf.get(v.participantId)!, option: v.optionId, accepted: v.accepted })),
    retrySummary: null, winners: [],
  };
  if (room.phase === 'completed') room.winners = tally(room);
  if (room.round > 1) {
    // Anonymous summary of the reasons given in the round that ended without agreement
    const { accepted, rejected } = await Feedback.countByRoomAndRound(room.id, room.round - 1, db);
    room.retrySummary = `No shared choice. Reasons submitted: ${rejected} for rejection, ${accepted} for acceptance.`;
  }
  return room;
}

// Locks the room, applies `change` and returns the room's new state, all in one transaction.
function mutate(key: 'code' | 'id', value: string, change: (room: Room, db: PoolClient) => Promise<void>) {
  return transaction(async db => {
    const row = key === 'code' ? await Rooms.lockByJoinCode(value, db) : await Rooms.lockById(value, db);
    if (!row) throw new HttpError(404, 'Room not found');
    await change(await load(row, db), db);
    return load(await Rooms.findById(row.id, db), db);
  });
}

export async function getRoom(id: string) {
  const row = await Rooms.findById(id);
  if (!row) throw new HttpError(404, 'Room not found');
  return load(row);
}

export async function createRoom(user: string, name: string, mode: unknown) {
  if (mode !== 'majority' && mode !== 'unanimous') throw new HttpError(400, 'Invalid decisionMode');
  for (;;) {
    try {
      return await transaction(async db => {
        const row = await Rooms.create({ joinCode: randomBytes(4).toString('hex').toUpperCase(), decisionMode: mode }, db);
        await Participants.create({ roomId: row.id, userId: user, displayName: name, role: 'host' }, db);
        return load(row, db);
      });
    } catch (error: any) {
      // The random join code is already taken: try another
      if (error?.code !== '23505' || error.constraint !== 'room_join_code_key') throw error;
    }
  }
}

export function joinRoom(user: string, code: string, name: string) {
  return mutate('code', code, async (room, db) => {
    if (room.roster.some(p => p.id === user)) return;
    if (room.phase !== 'lobby') throw new HttpError(409, 'Roster locked');
    await Participants.create({ roomId: room.id, userId: user, displayName: name, role: 'guest' }, db);
  });
}

export function member(room: Room, user: string) {
  const seat = room.roster.find(p => p.id === user);
  if (!seat) throw new HttpError(403, 'Not a room member');
  return seat;
}

export function snapshot(room: Room, user: string) {
  const seat = member(room, user);
  return {
    id: room.id, code: room.code, decisionMode: room.decisionMode, phase: room.phase,
    round: room.round, roster: room.roster.map(({ id, displayName, role }) => ({ id, displayName, role })),
    options: room.options, winners: room.winners,
    ownVotes: room.votes.filter(v => v.user === user).map(({option, accepted}) => ({option, accepted})),
    progress: { cast: room.votes.length, required: room.options.length * room.roster.length },
    ...(seat.role === 'host' && {
      conversation: room.conversation, draft: room.draft, retrySummary: room.retrySummary,
    }),
  };
}

const fixtures = [
  [['Picnic', 'Bring lunch to a park.'], ['Board games', 'Play a game together.'], ['Movie night', 'Pick a film to watch.']],
  [['Nature walk', 'Take a walk outdoors.'], ['Craft night', 'Make something together.'], ['Potluck', 'Share a homemade dish.']],
];

export function hostAction(id: string, user: string, action: string, prompt: unknown) {
  return mutate('id', id, async (room, db) => {
    if (member(room, user).role !== 'host') throw new HttpError(403, 'Host only');
    if (action === 'cancel' && room.phase !== 'completed') {
      await Rooms.update(room.id, { phase: 'cancelled' }, db);
    } else if (action === 'start' && room.phase === 'lobby') {
      await Rooms.update(room.id, { phase: 'prompting' }, db);
    } else if (action === 'prompt' && room.phase === 'prompting') {
      await Prompts.create({ roomId: room.id, text: text(prompt, 'text', 1000), reply: 'Here are three sample ideas.' }, db);
      // Each prompt replaces the draft
      await Options.removeByRoom(room.id, db);
      const ideas = fixtures[(room.round - 1) % fixtures.length];
      for (const [position, [title, details]] of ideas.entries())
        await Options.create({ roomId: room.id, title, details, position }, db);
    } else if (action === 'publish' && room.phase === 'prompting' && room.draft.length) {
      await Options.publishByRoom(room.id, db);
      await Rooms.update(room.id, { phase: 'voting' }, db);
    } else {
      throw new HttpError(409, `Cannot ${action} in the current room state`);
    }
  });
}

export function vote(id: string, user: string, optionId: string, accepted: unknown, reason: unknown) {
  return mutate('id', id, async (room, db) => {
    const seat = member(room, user);
    if (typeof accepted !== 'boolean') throw new HttpError(400, 'Expected boolean accepted');
    const note = reason === undefined ? undefined : text(reason, 'reason', 500);
    const previous = room.votes.find(v => v.user === user && v.option === optionId);
    if (previous?.accepted === accepted) return;
    if (room.phase !== 'voting' || previous) throw new HttpError(409, 'Vote is locked');
    const option = room.options.find(o => o.id === optionId);
    if (!option) throw new HttpError(404, 'Unknown current option');
    await Votes.create({ participantId: seat.participantId, optionId, accepted }, db);
    if (note) await Feedback.create({
      participantId: seat.participantId, optionContext: option.title, accepted, reason: note, round: room.round,
    }, db);
    room.votes.push({ user, option: optionId, accepted });
    if (room.votes.length !== room.roster.length * room.options.length) return;

    // Everyone has voted on everything
    if (tally(room).length) {
      await Rooms.update(room.id, { phase: 'completed' }, db);
    } else {
      // No shared choice: same members, new round. Feedback is kept; options, votes and conversation are cleared.
      await Rooms.update(room.id, { phase: 'prompting', round: room.round + 1 }, db);
      await Options.removeByRoom(room.id, db); // also deletes their votes
      await Prompts.removeByRoom(room.id, db);
    }
  });
}
