import { HttpError } from "../errors.ts";
import type { Room } from "../rooms/room.ts";
import { db } from "./database.ts";

export async function insertRoom(room: Room): Promise<boolean> {
	const result = await db.query(
		"INSERT INTO rooms (id, code, state) VALUES ($1, $2, $3) ON CONFLICT (code) DO NOTHING",
		[room.id, room.code, room],
	);
	return result.rowCount === 1;
}

export async function findRoom(id: string): Promise<Room> {
	if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id))
		throw new HttpError(404, "Room not found");
	const { rows } = await db.query<{ state: Room }>(
		"SELECT state FROM rooms WHERE id = $1",
		[id],
	);
	if (!rows[0]) throw new HttpError(404, "Room not found");
	return rows[0].state;
}

type RoomSummary = Pick<Room, "id" | "code" | "decisionMode" | "phase"> & {
	role: Room["roster"][number]["role"];
	memberCount: number;
	winnerTitles: string[];
	updatedAt: Date;
};

export async function listPlayerRooms(playerId: string) {
	const { rows } = await db.query<RoomSummary>(`
		SELECT id, code, state->>'decisionMode' AS "decisionMode", state->>'phase' AS phase,
			(SELECT seat->>'role' FROM jsonb_array_elements(state->'roster') seat
			 WHERE seat->>'id' = $2) AS role,
			jsonb_array_length(state->'roster') AS "memberCount",
			ARRAY(SELECT opt->>'title' FROM jsonb_array_elements(state->'options')
				WITH ORDINALITY AS options(opt, pos)
				WHERE (state->'winners') ? (opt->>'id') ORDER BY pos) AS "winnerTitles",
			updated_at AS "updatedAt"
		FROM rooms
		WHERE (state->'roster') @> $1::jsonb
		ORDER BY updated_at DESC, id ASC
	`, [JSON.stringify([{ id: playerId }]), playerId]);
	return rows;
}

export async function updateRoom(
	key: "code" | "id",
	value: string,
	change: (room: Room) => void,
): Promise<Room> {
	const client = await db.connect();
	try {
		await client.query("BEGIN");
		const column = key === "code" ? "code" : "id::text";
		const { rows } = await client.query<{ state: Room }>(
			`SELECT state FROM rooms WHERE ${column} = $1 FOR UPDATE`,
			[value],
		);
		if (!rows[0]) throw new HttpError(404, "Room not found");

		const room = rows[0].state;
		change(room);
		await client.query(`UPDATE rooms SET state = $1::jsonb, updated_at = statement_timestamp()
			WHERE id = $2 AND state IS DISTINCT FROM $1::jsonb`, [
			room,
			room.id,
		]);
		await client.query("COMMIT");
		return room;
	} catch (error) {
		await client.query("ROLLBACK");
		throw error;
	} finally {
		client.release();
	}
}
