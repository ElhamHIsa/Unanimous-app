// The phone's location, shared by every screen (asked for at most once per app session).
// Used to center the host's place search and to show each person their own distance to places.
// It never leaves the phone except as `near` on the host's prompt, which the server doesn't store.
import * as Location from 'expo-location';
import { useSyncExternalStore } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import type { LatLng } from '@/api/types';

export type LocationStatus =
  | 'checking' // reading the current permission
  | 'undetermined' // never asked: show the "share location" prompt
  | 'granted'
  | 'denied'
  | 'unavailable'; // no location services (e.g. an unsupported browser)

interface LocationState {
  status: LocationStatus;
  coords: LatLng | null;
  canAskAgain: boolean; // false once iOS/Android stop showing the system dialog: send people to Settings
  dismissed: boolean; // "Not now" was tapped: stop showing the prompt this session
}

let state: LocationState = { status: 'checking', coords: null, canAskAgain: true, dismissed: false };
const listeners = new Set<() => void>();
let started = false;

function update(patch: Partial<LocationState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

async function readCoords() {
  try {
    // Last known is instant on phones; the fresh fix replaces it a moment later.
    const last = Platform.OS === 'web' ? null : await Location.getLastKnownPositionAsync();
    if (last) update({ coords: pick(last) });
    const fresh = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    update({ coords: pick(fresh) });
  } catch {
    // Permission is granted but no fix (e.g. location services off): distances just stay hidden.
  }
}

function pick({ coords }: Location.LocationObject): LatLng {
  return { latitude: coords.latitude, longitude: coords.longitude };
}

async function apply(permission: Location.LocationPermissionResponse) {
  if (permission.granted) {
    update({ status: 'granted', canAskAgain: permission.canAskAgain });
    await readCoords();
  } else {
    update({
      status: permission.status === 'undetermined' ? 'undetermined' : 'denied',
      canAskAgain: permission.canAskAgain,
    });
  }
}

async function check() {
  try {
    await apply(await Location.getForegroundPermissionsAsync());
  } catch {
    update({ status: 'unavailable' });
  }
}

function start() {
  if (started) return;
  started = true;
  void check();
  // Coming back from Settings (or the background) may have changed the permission or position.
  AppState.addEventListener('change', (next) => {
    if (next === 'active') void check();
  });
}

/** Shows the system "Allow location?" dialog, or opens Settings if the phone won't show it again. */
async function request() {
  if (!state.canAskAgain && Platform.OS !== 'web') {
    await Linking.openSettings();
    return;
  }
  try {
    await apply(await Location.requestForegroundPermissionsAsync());
  } catch {
    update({ status: 'unavailable' });
  }
}

function dismiss() {
  update({ dismissed: true });
}

function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDeviceLocation() {
  const current = useSyncExternalStore(subscribe, () => state, () => state);
  return { ...current, request, dismiss };
}
