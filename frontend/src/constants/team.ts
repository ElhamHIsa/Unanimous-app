// Who built Unanimous (Meet the team page) and how to reach us (Contact page).
// Edit the details here; the pages update automatically.

export interface TeamMember {
	name: string;
	role: string;
	blurb: string; // one sentence on what they built
}

// TODO(team): confirm every name, role and blurb before the demo.
export const TEAM: TeamMember[] = [
	{
		name: "Elham Isa",
		role: "Backend/AI Engineer",
		blurb: "Built the AI suggestions, the maps lookup, room chat, and other backend features",
	},
	{
		name: "Roberto Pena",
		role: "Frontend/UI Designer",
		blurb: "Designed and implemented the frontend of the app in Figma, TypeScript, and React Native.",
	},
	{
		name: "Miles Plurad",
		role: "Full-Stack & Infrastructure Engineer",
		blurb: `Worked across the stack including:
- Designed the content of the Figma frames.
- Built API endpoints for Unanimous's core game mechanics.
- Set up sign-in with Better Auth and email verification through Resend.
- Deployed the frontend, API, and Postgres database on Render.
- Configured the Unanimous domain on Cloudflare.`,
	},
	{
		name: "Felipe Balart",
		role: "Blockchain Manager",
		blurb: "Built the backend that keeps every room, vote and match in sync.",
	},
];

export const REPO_URL = "https://github.com/ElhamHIsa/Unanimous-app";
export const ISSUES_URL = `${REPO_URL}/issues`;

// an inbox your team actually checks.
export const CONTACT_EMAIL = "contact@unanimous.dev";
