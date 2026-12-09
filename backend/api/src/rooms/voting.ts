import { HttpError } from "../errors.ts";
import { requireText } from "../validation.ts";
import { rememberOptions, requireMember, type Room } from "./room.ts";

export function recordVote(
	room: Room,
	playerId: string,
	optionId: string,
	accepted: unknown,
	reason: unknown,
) {
	requireMember(room, playerId);
	if (typeof accepted !== "boolean")
		throw new HttpError(400, "Expected boolean accepted");
	const note =
		reason === undefined ? undefined : requireText(reason, "reason", 500);
	const previous = room.votes.find(
		(vote) => vote.user === playerId && vote.option === optionId,
	);
	if (previous?.accepted === accepted) return;
	if (room.phase !== "voting" || previous)
		throw new HttpError(409, "Vote is locked");

	const option = room.options.find((option) => option.id === optionId);
	if (!option) throw new HttpError(404, "Unknown current option");
	room.votes.push({ user: playerId, option: optionId, accepted });
	if (note)
		room.feedback.push({
			round: room.round,
			title: option.title,
			accepted,
			reason: note,
		});

	if (room.votes.length === room.roster.length * room.options.length)
		resolveRound(room);
}

function resolveRound(room: Room) {
	const scores = room.options.map((option) => ({
		id: option.id,
		approvals: room.votes.filter(
			(vote) => vote.option === option.id && vote.accepted,
		).length,
	}));
	const target =
		room.decisionMode === "unanimous"
			? room.roster.length
			: Math.max(...scores.map((score) => score.approvals));
	room.winners = scores
		.filter((score) => score.approvals === target)
		.map((score) => score.id);

	if (room.winners.length) {
		room.phase = "completed";
		return;
	}

	rememberOptions(room, room.options, true);
	room.round++;
	room.retry = { round: room.round, status: "pending" };
	room.phase = "prompting";
	room.options = [];
	room.votes = [];
	room.draft = [];
}
