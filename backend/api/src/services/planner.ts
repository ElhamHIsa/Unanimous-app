// The planning assistant: turns the host's prompt into room options.
//   1. Gemma suggests 3-5 ideas, each with an optional Google Maps search.
//   2. Each search is looked up with Places, which adds the real name, photo, price, rating and location.
//
// Gemma can be reached two ways, picked from the environment (backend/.env locally):
//   - Cloudflare Workers AI: CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID
//   - Google AI Studio:      GEMMA_API_KEY
// AI_MODEL overrides the model for either. With neither configured, planIdeas() returns null and
// the room falls back to sample ideas (so tests and teammates without a key keep working).

import { searchPlaces, type Near, type Place } from "./ai_retrieval_service.ts";
import type { PlanningTurn } from "../rooms/room.ts";
import type { retryGuidance } from "../rooms/retry.ts";

const CLOUDFLARE_MODEL = "@cf/google/gemma-4-26b-a4b-it";
const GOOGLE_MODEL = "gemma-4-26b-a4b-it"; // "gemma-4-31b-it" is the larger model
const TIMEOUT_MS = 30_000;
const MIN_IDEAS = 3;
const MAX_IDEAS = 5;

export type Idea = { title: string; details: string; place: Place | null };
export type Plan = { reply: string; ideas: Idea[] };
type RawIdea = { title: string; details: string; placeQuery: string | null };

export type PlanRequest = {
	prompt: string;
	conversation: PlanningTurn[]; // earlier turns, oldest first
	previousIdeas: { title: string; details: string }[];
	constraints?: ReturnType<typeof retryGuidance>["constraints"];
	near?: Near; // the host's location, if they shared it (used for the search only, never stored)
};

const SYSTEM_INSTRUCTION = `You are the planning assistant in Unanimous, an app where a group decides what to do together by swiping on options.
The host describes what the group wants. Suggest ${MIN_IDEAS} to ${MAX_IDEAS} distinct, concrete options.

Reply with ONLY a JSON object, no other text, in exactly this shape:
{"reply": string, "ideas": [{"title": string, "details": string, "placeQuery": string or null}]}

- reply: 1-2 friendly sentences to the host about the options.
- title: short, at most 60 characters.
- details: one or two sentences on why the group might like it, at most 200 characters.
- placeQuery: a Google Maps search for a real place to do it, like "ramen restaurant", "bowling alley" or "rooftop bar".
  Don't add a city unless the host named one; the search is already centered near the group.
  Use null for ideas that aren't at a place (e.g. a movie night at home).
- Never invent prices, addresses, distances, ratings or opening hours. The app adds real ones.
- If the host asks to change the previous options, adjust them rather than starting over.
- On a retry, use the planning history and broad constraints to suggest alternatives to the published set.
  Never speculate about voters, their reasons, or how many people wanted a change.
- If the host's message is unrelated to planning, still offer reasonable ideas and say so in reply.`;

type Message = { role: "user" | "model"; text: string };

/** Returns the plan, or null when no AI provider is configured. Throws if the AI call fails. */
export async function planIdeas(request: PlanRequest): Promise<Plan | null> {
	const ask = chooseProvider();
	if (!ask) return null;

	const text = await ask(buildMessages(request));
	const plan = parsePlan(text);
	const ideas = await Promise.all(plan.ideas.map((idea) => withPlace(idea, request.near)));
	return { reply: plan.reply, ideas: dedupe(ideas) };
}

function chooseProvider(): ((messages: Message[]) => Promise<string>) | null {
	const { CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, GEMMA_API_KEY } = process.env;
	if (CLOUDFLARE_API_TOKEN && CLOUDFLARE_ACCOUNT_ID) {
		return (messages) => askCloudflare(CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, messages);
	}
	if (GEMMA_API_KEY) return (messages) => askGoogle(GEMMA_API_KEY, messages);
	return null;
}

// Earlier turns let the host refine ("cheaper", "closer", "more like the second one").
function buildMessages(request: PlanRequest): Message[] {
	// One ordered transcript also supports adjacent assistant turns after a retry.
	const context = [
		request.conversation.length && `Planning transcript (oldest first): ${JSON.stringify(request.conversation)}`,
		request.previousIdeas.length && `Current draft: ${JSON.stringify(request.previousIdeas)}`,
		request.constraints?.length && `Broad changes for previous options: ${JSON.stringify(request.constraints)}`,
		request.near && "The group shared its location; searches will be centered on it.",
	].filter(Boolean);
	return [{ role: "user", text: [...context, request.prompt].join("\n\n") }];
}

// Cloudflare's OpenAI-compatible endpoint.
async function askCloudflare(token: string, accountId: string, messages: Message[]): Promise<string> {
	const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/v1/chat/completions`;
	const data = await postJson<{ choices?: { message?: { content?: string | null } }[] }>(
		url,
		{ Authorization: `Bearer ${token}` },
		{
			model: process.env.AI_MODEL || CLOUDFLARE_MODEL,
			messages: [
				{ role: "system", content: SYSTEM_INSTRUCTION },
				...messages.map((m) => ({ role: m.role === "model" ? "assistant" : "user", content: m.text })),
			],
			temperature: 0.8,
			max_tokens: 1500,
			// Gemma 4 "thinks" before answering by default: ~5x slower and costlier for no gain here.
			chat_template_kwargs: { enable_thinking: false },
		},
	);
	return data.choices?.[0]?.message?.content ?? "";
}

// Google AI Studio (Gemini API).
async function askGoogle(apiKey: string, messages: Message[]): Promise<string> {
	const model = encodeURIComponent(process.env.AI_MODEL || GOOGLE_MODEL);
	type Part = { text?: string; thought?: boolean };
	const data = await postJson<{ candidates?: { content?: { parts?: Part[] } }[] }>(
		`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
		{ "x-goog-api-key": apiKey },
		{
			systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
			contents: messages.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
			generationConfig: { temperature: 0.8, maxOutputTokens: 1500, thinkingConfig: { thinkingLevel: "minimal" } },
		},
	);
	const parts = data.candidates?.[0]?.content?.parts ?? [];
	return parts
		.filter((part) => !part.thought) // skip the model's reasoning
		.map((part) => part.text ?? "")
		.join("");
}

async function postJson<T>(url: string, headers: Record<string, string>, body: unknown): Promise<T> {
	const response = await fetch(url, {
		method: "POST",
		headers: { "Content-Type": "application/json", ...headers },
		body: JSON.stringify(body),
		signal: AbortSignal.timeout(TIMEOUT_MS),
	});
	if (!response.ok) {
		throw new Error(`AI request failed (${response.status})`);
	}
	return (await response.json()) as T;
}

/** Reads the model's answer. Tolerates code fences and text around the JSON. Exported for tests. */
export function parsePlan(text: string): { reply: string; ideas: RawIdea[] } {
	const start = text.indexOf("{");
	const end = text.lastIndexOf("}");
	if (start === -1 || end <= start) throw new Error("The AI did not return JSON");

	const data = JSON.parse(text.slice(start, end + 1)) as { reply?: unknown; ideas?: unknown };
	const ideas = (Array.isArray(data.ideas) ? data.ideas : [])
		.map((raw): RawIdea | null => {
			const idea = raw as Record<string, unknown>;
			const title = clean(idea?.title, 60);
			if (!title) return null;
			return { title, details: clean(idea.details, 200), placeQuery: clean(idea.placeQuery, 100) || null };
		})
		.filter((idea): idea is RawIdea => idea !== null)
		.slice(0, MAX_IDEAS);

	if (ideas.length === 0) throw new Error("The AI returned no usable ideas");
	return { reply: clean(data.reply, 500) || `Here are ${ideas.length} ideas.`, ideas };
}

function clean(value: unknown, limit: number): string {
	if (typeof value !== "string") return "";
	const text = value.replace(/\s+/g, " ").trim();
	return text.length > limit ? `${text.slice(0, limit - 1).trimEnd()}…` : text;
}

// Looks the idea up on Google Maps. A failed lookup keeps the idea, just without place data.
async function withPlace(idea: RawIdea, near?: Near): Promise<Idea> {
	// No Maps key configured: keep the AI's ideas, just without photos, prices or distances.
	if (!idea.placeQuery || !process.env.GOOGLE_MAPS_API_KEY) {
		return { title: idea.title, details: idea.details, place: null };
	}
	try {
		const [place] = await searchPlaces(idea.placeQuery, 1, near);
		if (!place) return { title: idea.title, details: idea.details, place: null };
		// Show the real place's name; the AI's title was a description of it.
		return { title: place.name || idea.title, details: idea.details, place };
	} catch {
		console.error("Place lookup failed");
		return { title: idea.title, details: idea.details, place: null };
	}
}

// Two ideas can resolve to the same real place; keep the first.
function dedupe(ideas: Idea[]): Idea[] {
	const seen = new Set<string>();
	return ideas.filter((idea) => {
		const key = idea.place ? `${idea.place.name}|${idea.place.address}` : `idea:${idea.title}`;
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}
