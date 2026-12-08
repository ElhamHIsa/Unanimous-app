import { emailOTP } from "better-auth/plugins";
import { APIError, createAuthMiddleware } from "better-auth/api";

export const emailVerificationOptions = {
	emailVerification: { sendOnSignUp: true, sendOnSignIn: false, autoSignInAfterVerification: false },
	hooks: {
		before: createAuthMiddleware(async (ctx) => {
			if (ctx.path === "/email-otp/send-verification-otp" && ctx.body?.type !== "email-verification") {
				throw new APIError("BAD_REQUEST", { message: "Only email verification codes are supported." });
			}
		}),
	},
};

export const verificationPlugin = emailOTP({
	overrideDefaultEmailVerification: true,
	storeOTP: "hashed",
	disableSignUp: true,
	async sendVerificationOTP({ email, otp, type }) {
		if (type !== "email-verification") throw new Error("Unsupported verification purpose");
		const key = process.env.RESEND_API_KEY;
		const from = process.env.RESEND_FROM_EMAIL;
		if (!key || !from) throw new Error("RESEND_API_KEY and RESEND_FROM_EMAIL are required for verification emails");
		const response = await fetch("https://api.resend.com/emails", {
			method: "POST",
			headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
			body: JSON.stringify({
				from, to: [email], subject: "Verify your Unanimous email",
				text: `Your Unanimous verification code is ${otp}. It expires in 5 minutes. If you did not create an account, ignore this email.`,
			}),
			signal: AbortSignal.timeout(10000),
		});
		if (!response.ok) throw new Error(`Resend rejected verification email (HTTP ${response.status})`);
	},
});
