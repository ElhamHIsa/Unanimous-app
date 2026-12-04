// Runtime config, read from .env (only EXPO_PUBLIC_* variables reach the app).

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

// true until the backend is ready: the app talks to an in-app mock (step 2).
export const USE_MOCK_API = process.env.EXPO_PUBLIC_USE_MOCK_API !== 'false';