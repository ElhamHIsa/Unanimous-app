// Delete only the retired bearer session. Better Auth manages the active cookie.
export async function removeLegacySession() {
  if (typeof window !== 'undefined') window.localStorage.removeItem('unanimous.session');
}
