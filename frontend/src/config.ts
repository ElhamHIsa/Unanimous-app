import { Platform } from 'react-native';

export const API_URL = Platform.OS === 'web'
  ? (typeof window !== 'undefined' ? window.location.origin : 'http://localhost')
  : (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export const USE_MOCK_API = process.env.EXPO_PUBLIC_USE_MOCK_API === 'true';