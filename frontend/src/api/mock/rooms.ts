// Mock room endpoints: the same rules and errors as backend/src/room.ts, running inside the app.
// Pretend players ("bots") join your rooms and vote, so you can test the whole flow alone.
// Room code DEMO joins a practice room whose host is a bot, to test the guest side.
import { ApiError } from '../client';
import type { OptionPlace, Room, RoomMessage, RoomsApi, RoomSummary } from '../types';
import { requirePlayer } from './auth';
import { currentSession, db, delay, newId, ready, save, type MockRoom } from './db';

const BOT_NAMES = ['Jamie', 'Morgan'];
const DEMO_CODE = 'DEMO';

// What the mock "planning assistant" suggests, in rotation.
const IDEA_SETS: [title: string, details: string][][] = [
  [
    ['The Classic Burger', 'Smash burgers, crispy fries and milkshakes. Open until 11 pm.'],
    ['Margherita Pizza Co.', 'Wood-fired pizzas to share and a big patio.'],
    ['Taco Truck Night', 'Street tacos and horchata at the food truck park.'],
    ['Sushi Bar', 'Rolls, ramen and a long counter for groups.'],
  ],
  [
    ['Picnic & lawn games', 'Bring food to the park, with frisbee and cornhole. Free, about 2–3 hours.'],
    ['Sunset hike', 'An easy 3-mile loop with a view at the top. Free, about 2 hours.'],
    ['Kayak rental', 'Paddle the river in pairs. About $20 a person for 2 hours.'],
    ['Botanical garden', 'A slow walk through the greenhouses and gardens. About $8 a person.'],
  ],
  [
    ['Board game café', 'Hundreds of games and snacks. About $10 a person, 3 hours at a table.'],
    ['Bowling', 'Two games, shoes included. About $15 a person.'],
    ['Escape room', 'A 60-minute puzzle room for up to 8 people. About $30 a person.'],
    ['Movie night', 'Pick a film at the theater downtown. About $12 a person.'],
  ],
];

// Demo place data (fictional places around Champaign-Urbana), so prices and distances show offline.
// No photos: real ones come from Google Maps through the real backend.
function demoPlace(name: string, price: string, rating: number, latitude: number, longitude: number): OptionPlace {
  return {
    name, address: 'Champaign, IL (demo)', description: null, descriptionIsAiGenerated: false, reviewSummary: null,
    photoUrl: null, photoAuthor: null, location: { latitude, longitude }, price, rating, mapsUrl: null,
  };
}
const DEMO_PLACES: Record<string, OptionPlace> = {
  'The Classic Burger': demoPlace('The Classic Burger', '$10–20', 4.5, 40.1164, -88.2434),
  'Margherita Pizza Co.': demoPlace('Margherita Pizza Co.', '$10–20', 4.3, 40.1105, -88.2272),
  'Taco Truck Night': demoPlace('Taco Truck Night', '$', 4.7, 40.1020, -88.2290),
  'Sushi Bar': demoPlace('Sushi Bar', '$20–30', 4.4, 40.1137, -88.2093),
  'Board game café': demoPlace('Board game café', '$', 4.8, 40.1150, -88.2410),
  'Bowling': demoPlace('Bowling', '$$', 4.1, 40.1385, -88.2585),
  'Escape room': demoPlace('Escape room', '$20–30', 4.6, 40.1170, -88.2440),
};

// ---- helpers ---------------------------------------------------------------

function requireText(value: unknown, field: string, limit: number) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > limit) {
    throw new ApiError(400, `Expected ${field} (1-${limit} characters)`);
  }
  return value.trim();
}

function findRoom(roomId: string) {
  const room = db.rooms.find((r) => r.id === roomId);
  if (!room) throw new ApiError(404, 'Room not found');
  return room;
}

function seat(room: MockRoom, userId: string) {
  const member = room.members.find((m) => m.userId === userId);
  if (!member) throw new ApiError(403, 'Not a room member');
  return member;
}

function newCode() {
  let code: string;
  do {
    code = Array.from({ length: 8 }, () => '0123456789ABCDEF'[Math.floor(Math.random() * 16)]).join('');
  } while (db.rooms.some((r) => r.code === code));
  return code;
}

function newRoom(decisionMode: MockRoom['decisionMode'], members: MockRoom['members']): MockRoom {
  const now = Date.now();
  return {
    id: newId(),
    code: newCode(),
    decisionMode,
    phase: 'lobby',
    round: 1,
    members,
    conversation: [],
    draft: [],
    options: [],
    votes: [],
    feedback: [],
    winners: [],
    retryStatus: null,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

// Majority: every option tied for the most accepts. Unanimous: every option everyone accepted.
function tally(room: MockRoom) {
  const counts = room.options.map((o) => room.votes.filter((v) => v.optionId === o.id && v.accepted).length);
  const target = room.decisionMode === 'unanimous' ? room.members.length : Math.max(...counts);
  return room.options.filter((_, i) => counts[i] === target).map((o) => o.id);
}

function needsRetry(room: MockRoom) {
  return room.phase === 'prompting' && (room.retryStatus === 'pending' ||
    (room.retryStatus === undefined && room.round > 1 && !room.draft.length && !room.conversation.length));
}

// The room as one user sees it (host-only fields only for the host), copied so screens can't edit the "database".
function snapshot(room: MockRoom, userId: string): Room {
  const me = seat(room, userId);
  const view: Room = {
    id: room.id,
    code: room.code,
    decisionMode: room.decisionMode,
    phase: room.phase,
    round: room.round,
    roster: room.members.map(({ userId: id, displayName, role }) => ({ id, displayName, role })),
    options: room.options,
    winners: room.winners,
    messages: room.messages ?? [],
    ownVotes: room.votes.filter((v) => v.userId === userId).map((v) => ({ option: v.optionId, accepted: v.accepted })),
    progress: { cast: room.votes.length, required: room.options.length * room.members.length },
  };
  if (me.role === 'host') {
    view.conversation = room.conversation;
    view.draft = room.draft;
    view.retryStatus = needsRetry(room) ? 'pending' : null;
  }

  if (room.phase === 'completed') {
    view.acceptCounts = Object.fromEntries(
      room.options.map((o) => [o.id, room.votes.filter((v) => v.optionId === o.id && v.accepted).length]),
    );
  }

  return JSON.parse(JSON.stringify(view)) as Room;
}

// ---- live updates (stands in for the WebSocket) ---------------------------

const listeners = new Map<string, Set<() => void>>();

// Call after every change to a room: saves, tells subscribers, lets the bots react.
function touch(room: MockRoom) {
  room.updatedAt = Date.now();
  save();
  listeners.get(room.id)?.forEach((onChange) => onChange());
  scheduleBots(room);
}

// ---- the room's rules -----------------------------------------------------

// The planning assistant answers a prompt with a fresh draft (each prompt replaces the draft).
function suggest(room: MockRoom, asked?: string) {
  rememberOptions(room, room.draft, false);
  const ideas = IDEA_SETS[room.conversation.length % IDEA_SETS.length];
  const hadNotes = room.feedback.some((f) => f.round === room.round - 1 && !f.accepted);
  room.conversation.push({
    ...(asked && { text: asked }),
    reply: asked ? `Here are ${ideas.length} ideas for “${asked}”. Ask me to change anything, or tap Done to share them with the room.`
      : `${hadNotes ? 'No shared choice this round.' : 'No one shared a reason this round.'} Here are some other demo options.`,
    round: room.round,
    ideas: ideas.map(([title, details]) => ({ title, details })),
  });
  room.draft = ideas.map(([title, details]) => ({ id: newId(), title, details, place: DEMO_PLACES[title] ?? null }));
  room.retryStatus = null;
}

function publishDraft(room: MockRoom) {
  room.options = room.draft;
  room.draft = [];
  room.phase = 'voting';
  rememberOptions(room, room.options, true);
}

function rememberOptions(room: MockRoom, options: MockRoom['options'], published: boolean) {
  const turn = room.conversation.at(-1);
  if (!turn || !options.length) return;
  turn.ideas ??= options.map(({ title, details }) => ({ title, details }));
  turn.round ??= room.round;
  if (published) turn.published = true;
}

function recordVote(room: MockRoom, userId: string, optionId: string, accepted: boolean, reason?: string) {
  room.votes.push({ userId, optionId, accepted });
  const option = room.options.find((o) => o.id === optionId);
  if (reason && option) room.feedback.push({ round: room.round, optionTitle: option.title, accepted, reason });
  if (room.votes.length === room.members.length * room.options.length) finishRound(room);
  touch(room);
}

function finishRound(room: MockRoom) {
  const winners = tally(room);
  if (winners.length) {
    room.phase = 'completed';
    room.winners = winners;
    return;
  }
  rememberOptions(room, room.options, true); // Retain ballots published before turn history existed.
  room.retryStatus = 'pending';
  room.phase = 'prompting';
  room.round += 1;
  room.options = [];
  room.draft = [];
  room.votes = [];
}

// ---- chat -----------------------------------------------------------------

const KEPT_MESSAGES = 200;
const BOT_REPLIES = [
  'Sounds good to me!',
  'I’m in 👍',
  'Anything cheap works for me.',
  'Can we go somewhere close?',
  'Ooh, I like that idea.',
  'I can be there by 7.',
  'Haha yes',
];

function addMessage(room: MockRoom, from: MockRoom['members'][number], text: string) {
  const message: RoomMessage = { id: newId(), from: from.userId, name: from.displayName, text, sentAt: new Date().toISOString() };
  room.messages = [...(room.messages ?? []), message].slice(-KEPT_MESSAGES);
  return message;
}

// A pretend player answers a real person's message, so chat can be tried alone.
function botReply(room: MockRoom, after: RoomMessage) {
  const bots = room.members.filter((m) => m.isBot);
  if (!bots.length) return;
  later(`${room.id}:chat:${after.id}`, 1500 + Math.random() * 1500, () =>
    botAct(
      room.id,
      (r) => r.phase !== 'cancelled' && r.messages?.at(-1)?.id === after.id, // nobody has spoken since
      (r) => {
        const bot = bots[Math.floor(Math.random() * bots.length)];
        addMessage(r, bot, BOT_REPLIES[Math.floor(Math.random() * BOT_REPLIES.length)]);
      },
    ),
  );
}

// ---- bots -----------------------------------------------------------------

const scheduled = new Set<string>(); // bot actions that already have a timer

function later(key: string, ms: number, action: () => void) {
  if (scheduled.has(key)) return;
  scheduled.add(key);
  setTimeout(() => {
    scheduled.delete(key);
    void ready().then(action, () => { /* Retry when the room is next opened. */ });
  }, ms);
}

// Runs `change` on the room's latest state, if `stillValid` says the moment hasn't passed.
function botAct(roomId: string, stillValid: (room: MockRoom) => boolean, change: (room: MockRoom) => void) {
  const room = db.rooms.find((r) => r.id === roomId);
  if (!room || !stillValid(room)) return;
  change(room);
  touch(room);
}

function scheduleBots(room: MockRoom) {
  const bots = room.members.filter((m) => m.isBot);
  const host = room.members.find((m) => m.role === 'host');

  // Pretend guests join a real person's room.
  if (room.phase === 'lobby' && !host?.isBot) {
    for (let i = bots.length; i < BOT_NAMES.length; i++) {
      later(`${room.id}:join:${i}`, 2500 * (i + 1 - bots.length), () =>
        botAct(
          room.id,
          (r) => r.phase === 'lobby' && r.members.filter((m) => m.isBot).length <= i,
          (r) => r.members.push({ userId: `bot-${newId()}`, displayName: BOT_NAMES[i], role: 'guest', isBot: true }),
        ),
      );
    }
  }

  // A pretend host (DEMO room) starts, prompts and publishes on its own.
  if (host?.isBot) {
    const hasHumans = room.members.some((m) => !m.isBot);
    if (room.phase === 'lobby' && hasHumans) {
      later(`${room.id}:host:start`, 5000, () =>
        botAct(room.id, (r) => r.phase === 'lobby', (r) => (r.phase = 'prompting')),
      );
    }
    if (room.phase === 'prompting' && room.draft.length === 0) {
      later(`${room.id}:host:prompt`, 4000, () =>
        botAct(
          room.id,
          (r) => r.phase === 'prompting' && r.draft.length === 0,
          (r) => suggest(r, needsRetry(r) ? undefined : 'Something fun for this weekend, not too expensive'),
        ),
      );
    }
    if (room.phase === 'prompting' && room.draft.length > 0) {
      later(`${room.id}:host:publish`, 4000, () =>
        botAct(room.id, (r) => r.phase === 'prompting' && r.draft.length > 0, publishDraft),
      );
    }
  }

  // Bots vote on every option, accepting about two thirds of the time.
  if (room.phase === 'voting') {
    for (const bot of bots) {
      room.options.forEach((option, index) => {
        if (room.votes.some((v) => v.userId === bot.userId && v.optionId === option.id)) return;
        later(`${room.id}:vote:${bot.userId}:${option.id}`, 1500 + index * 1200 + Math.random() * 1500, () => {
          const current = db.rooms.find((r) => r.id === room.id);
          if (!current || current.phase !== 'voting' || !current.options.some((o) => o.id === option.id)) return;
          if (current.votes.some((v) => v.userId === bot.userId && v.optionId === option.id)) return;
          recordVote(current, bot.userId, option.id, Math.random() < 0.65);
        });
      });
    }
  }
}

// A practice room hosted by a bot, for testing the guest screens alone.
function joinDemoRoom(playerId: string, name: string) {
  const room = newRoom('majority', [
    { userId: `bot-${newId()}`, displayName: BOT_NAMES[0], role: 'host', isBot: true },
    { userId: `bot-${newId()}`, displayName: BOT_NAMES[1], role: 'guest', isBot: true },
    { userId: playerId, displayName: name, role: 'guest', isBot: false },
  ]);
  db.rooms.push(room);
  touch(room);
  return snapshot(room, playerId);
}

// ---- host actions ---------------------------------------------------------

async function actingPlayer(ms = 400, registeredOnly = false) {
  await ready();
  const sessionId = currentSession()?.sessionId;
  const playerId = requirePlayer(registeredOnly);
  await delay(ms);
  await ready();
  if (currentSession()?.sessionId !== sessionId) throw new ApiError(409, 'Your demo session changed. Try again.');
  return playerId;
}

async function hostAction(roomId: string, action: 'start' | 'prompt' | 'publish' | 'cancel', text?: string) {
  const playerId = await actingPlayer();
  const room = findRoom(roomId);
  if (seat(room, playerId).role !== 'host') throw new ApiError(403, 'Host only');

  if (action === 'cancel' && room.phase !== 'completed') {
    if (room.phase === 'cancelled') return snapshot(room, playerId);
    room.phase = 'cancelled';
  } else if (action === 'start' && room.phase === 'lobby') {
    room.phase = 'prompting';
  } else if (action === 'prompt' && room.phase === 'prompting' && !needsRetry(room)) {
    suggest(room, requireText(text, 'text', 1000));
  } else if (action === 'publish' && room.phase === 'prompting' && room.draft.length) {
    publishDraft(room);
  } else {
    throw new ApiError(409, `Cannot ${action} in the current room state`);
  }

  touch(room);
  return snapshot(room, playerId);
}

// ---- the API --------------------------------------------------------------

export const mockRooms = {
  async create({ displayName, decisionMode }) {
    const playerId = await actingPlayer();
    const name = requireText(displayName, 'displayName', 50);
    if (decisionMode !== 'majority' && decisionMode !== 'unanimous') throw new ApiError(400, 'Invalid decisionMode');
    const room = newRoom(decisionMode, [{ userId: playerId, displayName: name, role: 'host', isBot: false }]);
    db.rooms.push(room);
    touch(room);
    return snapshot(room, playerId);
  },

  async join({ code, displayName }) {
    const playerId = await actingPlayer();
    const joinCode = requireText(code, 'code', 20).toUpperCase();
    const name = requireText(displayName, 'displayName', 50);
    if (joinCode === DEMO_CODE) return joinDemoRoom(playerId, name);

    const room = db.rooms.find((r) => r.code === joinCode);
    if (!room) throw new ApiError(404, 'Room not found');
    // Already a member: you get your seat back. New people can only join the lobby.
    if (!room.members.some((m) => m.userId === playerId)) {
      if (room.phase !== 'lobby') throw new ApiError(409, 'Roster locked');
      room.members.push({ userId: playerId, displayName: name, role: 'guest', isBot: false });
      touch(room);
    }
    return snapshot(room, playerId);
  },

  async get(roomId) {
    const playerId = await actingPlayer(150);
    const room = findRoom(roomId);
    const view = snapshot(room, playerId);
    scheduleBots(room); // wake the bots up again after a page refresh
    return view;
  },

  async listMine(): Promise<RoomSummary[]> {
    const playerId = await actingPlayer(400, true);
    return db.rooms
      .filter((r) => r.members.some((m) => m.userId === playerId))
      .sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id))
      .map((r) => ({
        id: r.id,
        code: r.code,
        decisionMode: r.decisionMode,
        phase: r.phase,
        role: seat(r, playerId).role,
        memberCount: r.members.length,
        winnerTitles: r.options.filter((o) => r.winners.includes(o.id)).map((o) => o.title),
        updatedAt: new Date(r.updatedAt).toISOString(),
      }));
  },

  start: (roomId) => hostAction(roomId, 'start'),
  prompt: (roomId, text) => hostAction(roomId, 'prompt', text),
  async retry(roomId, round) {
    const playerId = await actingPlayer();
    const room = findRoom(roomId);
    if (seat(room, playerId).role !== 'host') throw new ApiError(403, 'Host only');
    if (room.phase !== 'prompting' || room.round !== round || round < 2)
      throw new ApiError(409, 'Cannot retry in the current room state');
    if (needsRetry(room)) {
      suggest(room);
      touch(room);
    }
    return snapshot(room, playerId);
  },
  publish: (roomId) => hostAction(roomId, 'publish'),
  cancel: (roomId) => hostAction(roomId, 'cancel'),

  async sendMessage(roomId, text) {
    const playerId = await actingPlayer(150);
    const room = findRoom(roomId);
    const me = seat(room, playerId); // 403 for non-members
    if (room.phase === 'cancelled') throw new ApiError(409, 'This room was cancelled');
    const message = addMessage(room, me, requireText(text, 'text', 500));
    touch(room);
    botReply(room, message);
    return snapshot(room, playerId);
  },

  async vote(roomId, optionId, { accepted, reason }) {
    const playerId = await actingPlayer(150);
    const room = findRoom(roomId);
    seat(room, playerId);
    if (typeof accepted !== 'boolean') throw new ApiError(400, 'Expected boolean accepted');
    const note = reason === undefined ? undefined : requireText(reason, 'reason', 500);
    const previous = room.votes.find((v) => v.userId === playerId && v.optionId === optionId);
    if (previous?.accepted === accepted) return snapshot(room, playerId); // same vote again: no change
    if (room.phase !== 'voting' || previous) throw new ApiError(409, 'Vote is locked');
    if (!room.options.some((o) => o.id === optionId)) throw new ApiError(404, 'Unknown current option');
    recordVote(room, playerId, optionId, accepted, note);
    return snapshot(room, playerId);
  },

  subscribe(roomId, onChange, onError) {
    const sessionId = currentSession()?.sessionId;
    const set = listeners.get(roomId) ?? new Set<() => void>();
    const notify = () => {
      if (currentSession()?.sessionId !== sessionId) return;
      onChange();
    };
    try { seat(findRoom(roomId), requirePlayer()); }
    catch (error) { onError(error); return () => {}; }
    set.add(notify);
    listeners.set(roomId, set);
    return () => {
      set.delete(notify);
      if (!set.size && listeners.get(roomId) === set) listeners.delete(roomId);
    };
  },
} satisfies RoomsApi;