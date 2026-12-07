import * as SecureStore from 'expo-secure-store';

export async function removeLegacySession() {
  await SecureStore.deleteItemAsync('unanimous.session');
}
