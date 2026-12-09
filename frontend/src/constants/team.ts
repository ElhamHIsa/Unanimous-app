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
    name: 'Elhman Isa',
    role: 'Chief AI Innovation Architect',
    blurb: 'Turning ambitious ideas into intelligent systems that actually work.',
  },
  {
    name: 'Roberto Pena',
    role: 'Frontend/UI Designer',
    blurb: 'Designed and implemented the frontend of the app in Figma, TypeScript, and React Native.',
  },
  {
    name: 'Miles Plurad',
    role: 'Senior Autonomous Systems Engineer',
    blurb: 'Making machines smarter, workflows faster, and possibilities endless.',
  },
  {
    name: 'Felipe Balart',
    role: 'Vice Senior Blockchain Manager',
    blurb: 'I love creating cool solutions for everyday life',
  }
];

export const REPO_URL = 'https://github.com/ElhamHIsa/Unanimous-app';
export const ISSUES_URL = `${REPO_URL}/issues`;

// an inbox your team actually checks.
export const CONTACT_EMAIL = 'contact@unanimous.dev';