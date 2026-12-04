// Room endpoints (docs/api.md). Screens use `roomsApi`; it's the mock until EXPO_PUBLIC_USE_MOCK_API=false.
import { Platform } from 'react-native';
import { API_URL, USE_MOCK_API } from '@/config';
import { ApiError, apiFetch } from './client';
import { mockRooms } from './mock/rooms';
import type { Room, RoomsApi, RoomSummary } from './types';

const roomPath = (roomId: string, action = '') => `/rooms/${encodeURIComponent(roomId)}${action && `/${action}`}`;

// React Native's WebSocket takes headers as a 3rd argument (browsers' doesn't), so phones can send the token.
type NativeWebSocket = new (url: string, protocols: null, options: { headers: Record<string, string> }) => WebSocket;

// Phones: the backend sends {"type":"room.updated"} on /rooms/:id/events whenever the room changes.
function subscribeWithSocket(token: string, roomId: string, onChange: () => void) {
  const url = `${API_URL.replace(/^http/, 'ws')}${roomPath(roomId, 'events')}`;
  let socket: WebSocket | null = null;
  let stopped = false;
  let retry: ReturnType<typeof setTimeout> | undefined;

  const connect = () => {
    socket = new (WebSocket as unknown as NativeWebSocket)(url, null, {
      headers: { Authorization: `Bearer ${token}` },
    });
    socket.onopen = () => onChange(); // missed events aren't replayed, so refresh after every (re)connect
    socket.onmessage = () => onChange();
    socket.onclose = () => {
      if (!stopped) retry = setTimeout(connect, 2000);
    };
  };

  connect();
  return () => {
    stopped = true;
    clearTimeout(retry);
    socket?.close();
  };
}

// Web: browsers can't send the token on a WebSocket, so check every 2 seconds instead.
function subscribeWithPolling(onChange: () => void) {
  const timer = setInterval(onChange, 2000);
  return () => clearInterval(timer);
}

const httpRooms: RoomsApi = {
  create: (token, input) => apiFetch<Room>('/rooms', { method: 'POST', token, body: input }),
  join: (token, input) => apiFetch<Room>('/rooms/join', { method: 'POST', token, body: input }),
  get: (token, roomId) => apiFetch<Room>(roomPath(roomId), { token }),

  // NOT BUILT YET (backend): GET /rooms/mine -> RoomSummary[] (must be declared before GET /rooms/:id).
  // Until then the backend answers 404, so the list is just empty.
  async listMine(token) {
    try {
      return await apiFetch<RoomSummary[]>('/rooms/mine', { token });
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return [];
      throw error;
    }
  },

  start: (token, roomId) => apiFetch<Room>(roomPath(roomId, 'start'), { method: 'POST', token }),
  prompt: (token, roomId, text) => apiFetch<Room>(roomPath(roomId, 'prompt'), { method: 'POST', token, body: { text } }),
  publish: (token, roomId) => apiFetch<Room>(roomPath(roomId, 'publish'), { method: 'POST', token }),
  cancel: (token, roomId) => apiFetch<Room>(roomPath(roomId, 'cancel'), { method: 'POST', token }),
  vote: (token, roomId, optionId, input) =>
    apiFetch<Room>(`${roomPath(roomId, 'votes')}/${encodeURIComponent(optionId)}`, { method: 'PUT', token, body: input }),

  subscribe: (token, roomId, onChange) =>
    Platform.OS === 'web' ? subscribeWithPolling(onChange) : subscribeWithSocket(token, roomId, onChange),
};

export const roomsApi: RoomsApi = USE_MOCK_API ? mockRooms : httpRooms;