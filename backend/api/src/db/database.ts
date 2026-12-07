import pg from "pg";
import { readFile } from "node:fs/promises";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });

export async function initializeDatabase() {
	await db.query(await readFile(new URL("./baseline.sql", import.meta.url), "utf8"));
}

export async function checkReadiness() {
	await db.query("SELECT 1");
}
