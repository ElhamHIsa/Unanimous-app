import { db } from "./database.ts";

export async function insertGuest(id: string, tokenHash: string) {
	await db.query("INSERT INTO guests (id, token_hash) VALUES ($1, $2)", [
		id,
		tokenHash,
	]);
}

export async function findGuestId(tokenHash: string) {
	const { rows } = await db.query<{ id: string }>(
		"SELECT id FROM guests WHERE token_hash = $1",
		[tokenHash],
	);
	return rows[0]?.id;
}
