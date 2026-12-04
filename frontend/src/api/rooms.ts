// Room endpoints (docs/api.md). Screens use `roomsApi`; it's the mock until EXPO_PUBLIC_USE_MOCK_API=false.
import { USE_MOCK_API } from '@/config';
import { ApiError, apiFetch } from './client';
import { mockRooms } from './mock/rooms';
import type { Room, RoomsApi, RoomSummary } from './types';

const roomPath = (roomId: string, action = '') => `/rooms/${encodeURIComponent(roomId)}${action && `/${action}`}`;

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

  // For now: check every 3 seconds. Step 4 switches phones to the WebSocket (/rooms/:id/events).
  subscribe(_token, _roomId, onChange) {
    const timer = setInterval(onChange, 3000);
    return () => clearInterval(timer);
  },
};

export const roomsApi: RoomsApi = USE_MOCK_API ? mockRooms : httpRooms;