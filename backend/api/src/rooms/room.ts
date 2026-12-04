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

export const hostActions = ['start', 'prompt', 'publish', 'cancel'] as const;
type HostAction = typeof hostActions[number];

export function applyHostAction(room: Room, guestId: string, action: HostAction, prompt: unknown) {
  if (requireMember(room, guestId).role !== 'host') throw new HttpError(403, 'Host only');

  switch (action) {
    case 'start':
      if (room.phase !== 'lobby') break;
      room.phase = 'prompting';
      return;
    case 'prompt':
      if (room.phase !== 'prompting') break;
      room.conversation.push({ text: requireText(prompt, 'text', 1000), reply: 'Here are three sample ideas.' });
      room.draft = sampleRounds[(room.round - 1) % sampleRounds.length].map(([title, details]) => ({
        id: randomUUID(), title, details,
      }));
      return;
    case 'publish':
      if (room.phase !== 'prompting' || !room.draft.length) break;
      room.options = room.draft;
      room.draft = [];
      room.phase = 'voting';
      return;
    case 'cancel':
      if (room.phase === 'completed') break;
      room.phase = 'cancelled';
      return;
  }
  throw new HttpError(409, `Cannot ${action} in the current room state`);
}
