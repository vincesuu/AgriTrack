import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { SUPABASE_URL } from '@env';

// Keep the SDK's existing default key so installed sessions remain compatible.
export const AUTH_STORAGE_KEY = `sb-${
  new URL(SUPABASE_URL.trim()).hostname.split('.')[0]
}-auth-token`;

export async function readStoredSession(): Promise<Session | null> {
  const serialized = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
  if (!serialized) {
    return null;
  }
  let session: unknown;
  try {
    session = JSON.parse(serialized);
  } catch {
    throw new Error(
      'Your saved session could not be read. Please sign in again.',
    );
  }
  if (
    typeof session !== 'object' ||
    session === null ||
    !('access_token' in session) ||
    typeof session.access_token !== 'string' ||
    !session.access_token ||
    !('refresh_token' in session) ||
    typeof session.refresh_token !== 'string' ||
    !session.refresh_token ||
    !('expires_at' in session) ||
    typeof session.expires_at !== 'number' ||
    !('user' in session) ||
    typeof session.user !== 'object' ||
    session.user === null ||
    !('id' in session.user) ||
    typeof session.user.id !== 'string' ||
    !session.user.id
  ) {
    throw new Error(
      'Your saved session could not be read. Please sign in again.',
    );
  }
  // This identity only scopes local data. Supabase still authorizes every replay.
  return session as Session;
}
