import { API_URL, USE_MOCK_API } from '@/config';
import { subscribeToRoomSocket } from '@/room/socket';
import { ApiError, apiFetch } from './client';
import { mockRooms } from './mock/rooms';
import { openSessionSocket } from './session-client';
import type { Room, RoomsApi, RoomSummary } from './types';

const roomPath = (id: string, action = '') => `/rooms/${encodeURIComponent(id)}${action && `/${action}`}`;
const post = (path: string, body?: unknown) => apiFetch<Room>(path, { method: 'POST', body });

const httpRooms: RoomsApi = {
  listMine: () => apiFetch<RoomSummary[]>('/rooms/mine'),
  create: (input) => post('/rooms', input),
  join: (input) => post('/rooms/join', input),
  get: (id) => apiFetch<Room>(roomPath(id)),
  start: (id) => post(roomPath(id, 'start')),
  prompt: (id, text, near) => post(roomPath(id, 'prompt'), { text, near }),
  retry: (id, round, near) => post(roomPath(id, 'retry'), { round, near }),
  publish: (id) => post(roomPath(id, 'publish')),
  cancel: (id) => post(roomPath(id, 'cancel')),
  sendMessage: (id, text) => post(roomPath(id, 'messages'), { text }),
  vote: (id, optionId, body) =>
    apiFetch<Room>(`${roomPath(id, 'votes')}/${encodeURIComponent(optionId)}`, { method: 'PUT', body }),
  subscribe: (id, onChange, onError) => {
    const url = new URL(roomPath(id, 'events'), API_URL);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    return subscribeToRoomSocket(
      () => openSessionSocket(url.toString()),
      onChange,
      (expired) => onError(expired
        ? new ApiError(401, 'Your session has ended.')
        : new ApiError(0, 'Live updates disconnected. Please reconnect.')),
    );
  },
};

export const roomsApi: RoomsApi = USE_MOCK_API ? mockRooms : httpRooms;
