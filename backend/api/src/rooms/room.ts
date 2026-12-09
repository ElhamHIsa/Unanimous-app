import { randomUUID } from "node:crypto";
import { HttpError } from "../errors.ts";
import type { Place } from "../services/ai_retrieval_service.ts";
import type { Plan } from "../services/planner.ts";
import { requireText } from "../validation.ts";

// place: the real place behind the option (photo, price, location...), when the AI found one.
type Option = { id: string; title: string; details: string; place?: Place | null };
type Seat = { id: string; displayName: string; role: "host" | "guest" };
type Vote = { user: string; option: string; accepted: boolean };
// A chat message between room members. name is copied so it still shows if the roster changes.
export type Message = { id: string; from: string; name: string; text: string; sentAt: string };
type Feedback = {
	round: number;
	title: string;
	accepted: boolean;
	reason: string;
};

export type Room = {
	id: string;
	code: string;
	decisionMode: "majority" | "unanimous";
	phase: "lobby" | "prompting" | "voting" | "completed" | "cancelled";
	round: number;
	roster: Seat[];
	conversation: { text: string; reply: string }[];
	draft: Option[];
	options: Option[];
	votes: Vote[];
	feedback: Feedback[];
	retrySummary: string | null;
	winners: string[];
	messages?: Message[]; // optional: rooms created before chat existed have none
};

export function newRoom(
	hostId: string,
	displayName: string,
	code: string,
	decisionMode: unknown,
): Room {
	if (decisionMode !== "majority" && decisionMode !== "unanimous") {
		throw new HttpError(400, "Invalid decisionMode");
	}
	return {
		id: randomUUID(),
		code,
		decisionMode,
		phase: "lobby",
		round: 1,
		roster: [{ id: hostId, displayName, role: "host" }],
		conversation: [],
		draft: [],
		options: [],
		votes: [],
		feedback: [],
		retrySummary: null,
		winners: [],
		messages: [],
	};
}

export function requireMember(room: Room, playerId: string): Seat {
	const seat = room.roster.find((member) => member.id === playerId);
	if (!seat) throw new HttpError(403, "Not a room member");
	return seat;
}

export function joinRoom(room: Room, playerId: string, displayName: string) {
	if (room.roster.some((member) => member.id === playerId)) return;
	if (room.phase !== "lobby") throw new HttpError(409, "Roster locked");
	room.roster.push({ id: playerId, displayName, role: "guest" });
}

const sampleRounds = [
	[
		["Picnic", "Bring lunch to a park."],
		["Board games", "Play a game together."],
		["Movie night", "Pick a film to watch."],
	],
	[
		["Nature walk", "Take a walk outdoors."],
		["Craft night", "Make something together."],
		["Potluck", "Share a homemade dish."],
	],
];

function requireHost(room: Room, playerId: string) {
	if (requireMember(room, playerId).role !== "host")
		throw new HttpError(403, "Host only");
}

export function startRoom(room: Room, playerId: string) {
	requireHost(room, playerId);
	if (room.phase !== "lobby")
		throw new HttpError(409, "Cannot start in the current room state");
	room.phase = "prompting";
}

// Checked before calling the AI (so a guest can't spend AI credits) and again when saving.
export function assertCanPrompt(room: Room, playerId: string) {
	requireHost(room, playerId);
	if (room.phase !== "prompting")
		throw new HttpError(409, "Cannot prompt in the current room state");
}

// plan: the planning assistant's answer, or null to use the built-in sample ideas
// (when no AI is configured, e.g. in tests).
export function promptRoom(
	room: Room,
	playerId: string,
	prompt: unknown,
	plan: Plan | null = null,
) {
	assertCanPrompt(room, playerId);
	const text = requireText(prompt, "text", 1000);

	if (plan) {
		room.conversation.push({ text, reply: plan.reply });
		room.draft = plan.ideas.map(({ title, details, place }) => ({
			id: randomUUID(),
			title,
			details,
			place,
		}));
		return;
	}

	room.conversation.push({ text, reply: "Here are three sample ideas." });
	const ideas = sampleRounds[(room.round - 1) % sampleRounds.length];
	room.draft = ideas.map(([title, details]) => ({
		id: randomUUID(),
		title,
		details,
	}));
}

export function publishDraft(room: Room, playerId: string) {
	requireHost(room, playerId);
	if (room.phase !== "prompting" || room.draft.length === 0) {
		throw new HttpError(409, "Cannot publish in the current room state");
	}
	room.options = room.draft;
	room.draft = [];
	room.phase = "voting";
}

export function cancelRoom(room: Room, playerId: string) {
	requireHost(room, playerId);
	if (room.phase === "completed")
		throw new HttpError(409, "Cannot cancel in the current room state");
	room.phase = "cancelled";
}

export const MESSAGE_LIMIT = 500; // characters per message
export const KEPT_MESSAGES = 200; // older messages are dropped so the room stays small

// Any member can chat in any phase, except once the host has cancelled the room.
export function postMessage(room: Room, playerId: string, text: unknown) {
	const seat = requireMember(room, playerId);
	if (room.phase === "cancelled")
		throw new HttpError(409, "This room was cancelled");
	const message: Message = {
		id: randomUUID(),
		from: playerId,
		name: seat.displayName,
		text: requireText(text, "text", MESSAGE_LIMIT),
		sentAt: new Date().toISOString(),
	};
	room.messages = [...(room.messages ?? []), message].slice(-KEPT_MESSAGES);
}
