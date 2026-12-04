import { randomUUID } from 'node:crypto';
import { HttpError } from '../errors.ts';
import { requireText } from '../validation.ts';

type Option = { id: string; title: string; details: string };
type Seat = { id: string; displayName: string; role: 'host' | 'guest' };
type Vote = { user: string; option: string; accepted: boolean };
type Feedback = { round: number; title: string; accepted: boolean; reason: string };

export type Room = {
  id: string;
  code: string;
  decisionMode: 'majority' | 'unanimous';
  phase: 'lobby' | 'prompting' | 'voting' | 'completed' | 'cancelled';
  round: number;
  roster: Seat[];
  conversation: { text: string; reply: string }[];
  draft: Option[];
  options: Option[];
  votes: Vote[];
  feedback: Feedback[];
  retrySummary: string | null;
  winners: string[];
};

export function newRoom(hostId: string, displayName: string, code: string, decisionMode: unknown): Room {
  if (decisionMode !== 'majority' && decisionMode !== 'unanimous') {
    throw new HttpError(400, 'Invalid decisionMode');
  }
  return {
    id: randomUUID(),
    code,
    decisionMode,
    phase: 'lobby',
    round: 1,
    roster: [{ id: hostId, displayName, role: 'host' }],
    conversation: [],
    draft: [],
    options: [],
    votes: [],
    feedback: [],
    retrySummary: null,
    winners: [],
  };
}

export function requireMember(room: Room, guestId: string): Seat {
  const seat = room.roster.find(member => member.id === guestId);
  if (!seat) throw new HttpError(403, 'Not a room member');
  return seat;
}

export function joinRoom(room: Room, guestId: string, displayName: string) {
  if (room.roster.some(member => member.id === guestId)) return;
  if (room.phase !== 'lobby') throw new HttpError(409, 'Roster locked');
  room.roster.push({ id: guestId, displayName, role: 'guest' });
}

const sampleRounds = [
  [
    ['Picnic', 'Bring lunch to a park.'],
    ['Board games', 'Play a game together.'],
    ['Movie night', 'Pick a film to watch.'],
  ],
  [
    ['Nature walk', 'Take a walk outdoors.'],
    ['Craft night', 'Make something together.'],
    ['Potluck', 'Share a homemade dish.'],
  ],
];

function requireHost(room: Room, guestId: string) {
  if (requireMember(room, guestId).role !== 'host') throw new HttpError(403, 'Host only');
}

export function startRoom(room: Room, guestId: string) {
  requireHost(room, guestId);
  if (room.phase !== 'lobby') throw new HttpError(409, 'Cannot start in the current room state');
  room.phase = 'prompting';
}

export function promptRoom(room: Room, guestId: string, prompt: unknown) {
  requireHost(room, guestId);
  if (room.phase !== 'prompting') throw new HttpError(409, 'Cannot prompt in the current room state');

  const text = requireText(prompt, 'text', 1000);
  room.conversation.push({ text, reply: 'Here are three sample ideas.' });
  const ideas = sampleRounds[(room.round - 1) % sampleRounds.length];
  room.draft = ideas.map(([title, details]) => ({ id: randomUUID(), title, details }));
}

export function publishDraft(room: Room, guestId: string) {
  requireHost(room, guestId);
  if (room.phase !== 'prompting' || room.draft.length === 0) {
    throw new HttpError(409, 'Cannot publish in the current room state');
  }
  room.options = room.draft;
  room.draft = [];
  room.phase = 'voting';
}

export function cancelRoom(room: Room, guestId: string) {
  requireHost(room, guestId);
  if (room.phase === 'completed') throw new HttpError(409, 'Cannot cancel in the current room state');
  room.phase = 'cancelled';
}
