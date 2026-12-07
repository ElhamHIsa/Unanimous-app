import { createServer } from "node:http";
import express from "express";
import { toNodeHandler } from "better-auth/node";
import { auth, authenticate } from "./auth.ts";
import { initializeDatabase } from "./db/database.ts";
import { handleError } from "./errors.ts";
import { attachRoomEvents } from "./events.ts";
import { healthRoutes } from "./routes/health.ts";
import { createRoomRoutes } from "./routes/rooms.ts";

await initializeDatabase();

const app = express();
const server = createServer(app);
const notify = attachRoomEvents(server);

app.use((_req, res, next) => {
	res.set("Cache-Control", "no-store");
	next();
});
app.all([
	"/api/auth/sign-in/anonymous", "/api/auth/sign-up/email", "/api/auth/sign-in/email",
	"/api/auth/get-session", "/api/auth/sign-out",
], toNodeHandler(auth));
app.use(express.json({ limit: "8kb" }));
app.use("/healthz", healthRoutes);
app.get("/me", async (req, res) => {
	const { playerId } = await authenticate(req.headers);
	res.json({ playerId });
});
app.use("/rooms", createRoomRoutes(notify));
app.use(handleError);

server.listen(Number(process.env.PORT ?? 3000), "0.0.0.0", () => {
	const address = server.address();
	if (address && typeof address !== "string")
		console.log(`Listening on port ${address.port}`);
});
