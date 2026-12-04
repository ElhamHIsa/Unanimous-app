import { requireMember, type Room } from './room.ts';

export function snapshot(room: Room, guestId: string) {
  const seat = requireMember(room, guestId);
  const ownVotes = room.votes
    .filter(vote => vote.user === guestId)
    .map(({ option, accepted }) => ({ option, accepted }));

  return {
    id: room.id,
    code: room.code,
    decisionMode: room.decisionMode,
    phase: room.phase,
    round: room.round,
    roster: room.roster,
    options: room.options,
    winners: room.winners,
    ownVotes,
    progress: { cast: room.votes.length, required: room.options.length * room.roster.length },
    ...(seat.role === 'host' && {
      conversation: room.conversation,
      draft: room.draft,
      retrySummary: room.retrySummary,
    }),
  };
}
