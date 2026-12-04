// Small helpers shared by the voting screens.
import type { Room, RoomOption } from '@/api/types';

// Your vote on an option, if you've cast one.
export function voteFor(room: Room, optionId: string) {
  return room.ownVotes.find((v) => v.option === optionId);
}

// Options you haven't voted on yet, in order. The first one is the card you're on.
export function remainingOptions(room: Room): RoomOption[] {
  return room.options.filter((o) => !voteFor(room, o.id));
}

// One sentence on how this room picks a winner.
export function modeRule(room: Room) {
  return room.decisionMode === 'unanimous'
    ? 'Everyone has to accept the same option for it to win.'
    : 'The option with the most accepts wins.';
}