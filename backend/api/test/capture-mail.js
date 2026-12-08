// Preloaded only by the integration harness in its child process.
const originalFetch = globalThis.fetch;
const failed = new Set();
globalThis.fetch = async (input, init) => {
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
