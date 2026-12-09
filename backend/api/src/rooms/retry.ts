import { randomUUID } from "node:crypto";
import { HttpError } from "../errors.ts";
import type { Plan } from "../services/planner.ts";
import { requireHost, retryStatus, saveDraft, type Feedback, type Room } from "./room.ts";

// Only these labels can leave the private feedback boundary. Unrecognized notes
// still count as feedback being present, but none of their prose is forwarded.
const phrases = new Map<string, string>([
	["too expensive", "lower-cost"], ["too pricey", "lower-cost"], ["over budget", "lower-cost"],
	["cheaper", "lower-cost"], ["more affordable", "lower-cost"],
	["too far away", "closer"], ["too far", "closer"], ["closer", "closer"],
	["not my thing", "choose a different type of activity"],
	["did something like this recently", "avoid repeating similar activities"],
	["too loud", "quieter"], ["too noisy", "quieter"], ["quieter", "quieter"], ["less noise", "quieter"],
	["too crowded", "less crowded"], ["less crowded", "less crowded"],
	["too strenuous", "lower-exertion"], ["less walking", "lower-exertion"], ["too much walking", "lower-exertion"],
]);

function themesFor(reason: string) {
	const phrase = reason.trim().toLowerCase().replace(/[.!]+$/, "");
	const exact = phrases.get(phrase);
	if (exact) return [exact];
	// Do not infer direction from isolated keywords or mixed/negated statements.
	if (/\b(not|never|but|except|although|unless|however)\b|n['’]t\b|\?/.test(phrase)) return [];
	const request = phrase.replace(/^(?:please (?:make (?:it|this) )?|i(?:'d like| want| prefer) (?:something )?)/, "")
		.replace(/ (?:for|because) .+$/, "");
	const labels = request.split(/, | and /).map(part => phrases.get(part.trim()));
	return labels.every((label): label is string => label !== undefined) ? labels : [];
}

export function retryGuidance(feedback: Feedback[], failedRound: number) {
	const byOption = new Map<string, Set<string>>();
	let hasNotes = false;
	for (const { round, accepted, reason, title } of feedback) {
		if (round !== failedRound || accepted || !reason.trim()) continue;
		hasNotes = true;
		for (const label of themesFor(reason)) {
			const labels = byOption.get(title) ?? new Set<string>();
			labels.add(label);
			byOption.set(title, labels);
		}
	}
	return {
		hasNotes,
		constraints: Array.from(byOption, ([option, labels]) => ({ option, themes: [...labels] })),
	};
}

export function claimRetry(room: Room, playerId: string, round: unknown, claim = randomUUID()) {
	requireHost(room, playerId);
	if (!Number.isSafeInteger(round)) throw new HttpError(400, "Expected integer round");
	if (room.phase !== "prompting" || room.round !== round || round === 1)
		throw new HttpError(409, "This retry round is no longer active");
	const status = retryStatus(room);
	if (!status || status === "generating") return null;
	room.retry = { round, status: "generating", claim, expiresAt: Date.now() + 120_000 };
	return claim;
}

export function finishRetry(room: Room, round: number, claim: string,
	result: { plan: Plan | null; guidance: ReturnType<typeof retryGuidance> } | null) {
	const retry = room.retry;
	if (room.phase !== "prompting" || room.round !== round || retry?.round !== round ||
		retry.status !== "generating" || retry.claim !== claim || retry.expiresAt <= Date.now()) return false;
	if (!result) {
		room.retry = { round, status: "failed" };
		return true;
	}
	const { plan, guidance } = result;
	const labels = [...new Set(guidance.constraints.flatMap((c) => c.themes))]
		.filter(label => label !== "choose a different type of activity" && label !== "avoid repeating similar activities");
	const reply = !guidance.hasNotes
		? `No one shared a reason this round, so here are a few ${plan ? "different options" : "sample ideas"}.`
		: !plan ? "Here are a few sample ideas for the next round."
		: labels.length ? `Here are some ${labels.join(", ")} alternatives.`
		: guidance.constraints.length ? "Here are some alternatives that take a different direction."
		: "Here are a few different options for the next round.";
	saveDraft(room, plan, reply);
	room.retry = null;
	return true;
}
