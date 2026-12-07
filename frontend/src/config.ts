import Constants from 'expo-constants';
import { Platform } from 'react-native';

const DEV_API_PORT = 3000;

// In development on a phone, leave EXPO_PUBLIC_API_URL empty: the API is assumed to run on the same
// computer as the Expo dev server (`npm run dev` in backend/api), at whatever Wi-Fi address that has now.
function devApiUrl(): string | null {
  if (!__DEV__) return null;
  const host = Constants.expoConfig?.hostUri?.split(':')[0]; // e.g. "10.0.0.229:8081" -> "10.0.0.229"
  return host ? `http://${host}:${DEV_API_PORT}` : null;
}

export const API_URL = Platform.OS === 'web'
  ? (typeof window !== 'undefined' ? window.location.origin : 'http://localhost')
  : (process.env.EXPO_PUBLIC_API_URL || devApiUrl() || `http://localhost:${DEV_API_PORT}`).replace(/\/$/, '');

export const USE_MOCK_API = process.env.EXPO_PUBLIC_USE_MOCK_API === 'true';
