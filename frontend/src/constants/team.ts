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
    name: 'FILL IN',
    role: 'FILL IN',
    blurb: 'FILL IN',
  },
  {
    name: 'FILL IN',
    role: 'FILL IN',
    blurb: 'FILL IN',
  },
  {
    name: 'FILL IN',
    role: 'FILL IN',
    blurb: 'FILL IN',
  },
  {
    name: 'FILL IN',
    role: 'FILL IN',
    blurb: 'FILL IN',
  },
];

export const REPO_URL = 'https://github.com/ElhamHIsa/Unanimous-app';
export const ISSUES_URL = `${REPO_URL}/issues`;

// TODO(team): an inbox your team actually checks.
export const CONTACT_EMAIL = 'FILL IN';