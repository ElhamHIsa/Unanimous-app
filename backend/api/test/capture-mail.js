// Preloaded only by the integration harness in its child process.
const originalFetch = globalThis.fetch;
const failed = new Set();
let attempts = 0;
globalThis.fetch = async (input, init) => {
	if (process.env.GEMMA_API_KEY === "test-stub" && input.startsWith("https://generativelanguage.googleapis.com/")) {
		const body = JSON.parse(init.body);
		process.send({ plannerCall: { kind: "generate", body } });
		if (attempts++ === 0) return new Response("context limit: provider-private", { status: 400 });
		const text = JSON.stringify({ reply: "Provider reply", ideas: [
			{ title: "Coffee", details: "Try a café.", placeQuery: "café" },
		] });
		return Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
	}
	if (process.env.GOOGLE_MAPS_API_KEY === "test-stub" && input === "https://places.googleapis.com/v1/places:searchText") {
		process.send({ plannerCall: { kind: "places", body: JSON.parse(init.body) } });
		return Response.json({ places: [] });
	}
	if (input !== "https://api.resend.com/emails") return originalFetch(input, init);
	const { to: [email], text } = JSON.parse(init.body);
	if (email === "delivery-retry@example.com" && !failed.has(email)) {
		failed.add(email);
		return new Response(null, { status: 503 });
	}
	const otp = text.match(/\b\d{6}\b/)?.[0];
	if (!otp) throw new Error("Expected six-digit verification email");
	process.send({ email, otp });
	return Response.json({ id: "capture" });
};
