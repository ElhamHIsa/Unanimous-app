import { randomUUID } from 'node:crypto';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function text(value: unknown, field: string, limit: number) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > limit)
    throw new HttpError(400, `Expected ${field} (1-${limit} characters)`);
  return value.trim();
}

type Option = { id: string; title: string; details: string };
type Phase = 'lobby' | 'prompting' | 'voting' | 'completed' | 'cancelled';
export type Room = {
  id: string; code: string; decisionMode: 'majority' | 'unanimous'; phase: Phase; round: number;
  roster: { id: string; displayName: string; role: 'host' | 'guest' }[];
  conversation: { text: string; reply: string }[]; draft: Option[]; options: Option[];
  votes: { user: string; option: string; accepted: boolean }[];
  feedback: { round: number; title: string; accepted: boolean; reason: string }[];
  retrySummary: string | null; winners: string[];
};

export function newRoom(user: string, name: string, code: string, mode: unknown): Room {
  if (mode !== 'majority' && mode !== 'unanimous') throw new HttpError(400, 'Invalid decisionMode');
  return {
    id: randomUUID(), code, decisionMode: mode, phase: 'lobby', round: 1,
    roster: [{ id: user, displayName: name, role: 'host' }], conversation: [], draft: [],
    options: [], votes: [], feedback: [], retrySummary: null, winners: [],
  };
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
    round: room.round, roster: room.roster, options: room.options, winners: room.winners,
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

export function hostAction(room: Room, user: string, action: string, prompt: unknown) {
  if (member(room, user).role !== 'host') throw new HttpError(403, 'Host only');
  if (action === 'cancel' && room.phase !== 'completed') {
    room.phase = 'cancelled';
  } else if (action === 'start' && room.phase === 'lobby') {
    room.phase = 'prompting';
  } else if (action === 'prompt' && room.phase === 'prompting') {
    room.conversation.push({ text: text(prompt, 'text', 1000), reply: 'Here are three sample ideas.' });
    room.draft = fixtures[(room.round - 1) % fixtures.length].map(([title, details]) =>
      ({ id: randomUUID(), title, details }));
  } else if (action === 'publish' && room.phase === 'prompting' && room.draft.length) {
    room.options = room.draft;
    room.draft = [];
    room.phase = 'voting';
  } else {
    throw new HttpError(409, `Cannot ${action} in the current room state`);
  }
}

export function vote(room: Room, user: string, optionId: string, accepted: unknown, reason: unknown) {
  member(room, user);
  if (typeof accepted !== 'boolean') throw new HttpError(400, 'Expected boolean accepted');
  const note = reason === undefined ? undefined : text(reason, 'reason', 500);
  const previous = room.votes.find(v => v.user === user && v.option === optionId);
  if (previous?.accepted === accepted) return;
  if (room.phase !== 'voting' || previous) throw new HttpError(409, 'Vote is locked');
  const option = room.options.find(o => o.id === optionId);
  if (!option) throw new HttpError(404, 'Unknown current option');
  room.votes.push({ user, option: optionId, accepted });
  if (note) room.feedback.push({ round: room.round, title: option.title, accepted, reason: note });
  if (room.votes.length !== room.roster.length * room.options.length) return;

  const counts = room.options.map(o => room.votes.filter(v => v.option === o.id && v.accepted).length);
  const target = room.decisionMode === 'unanimous' ? room.roster.length : Math.max(...counts);
  room.winners = room.options.filter((_, i) => counts[i] === target).map(o => o.id);
  if (room.winners.length) {
    room.phase = 'completed';
  } else {
    const notes = room.feedback.filter(f => f.round === room.round);
    const rejects = notes.filter(f => !f.accepted).length;
    room.retrySummary = `No shared choice. Reasons submitted: ${rejects} for rejection, ${notes.length - rejects} for acceptance.`;
    room.round++;
    room.phase = 'prompting';
    room.options = [];
    room.votes = [];
    room.conversation = [];
  }
}
