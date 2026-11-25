import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { BOHOL_LOCATIONS } from '../constants/boholLocations';
import type { BoholLocation } from '../types/bohol';
import { supabase } from './supabase';
import { readStoredSession } from './sessionStorage';
import { runSupabaseRequest, withRequestTimeout } from './requestTimeout';

export type RegisterInput = {
  fullName: string;
  phone: string;
  municipality: BoholLocation;
  email: string;
  password: string;
};

export type RegisterResult = {
  confirmationRequired: boolean;
  session: Session | null;
};

type ProfileData = {
  fullName: string;
  phone: string;
  municipality: BoholLocation | null;
};

function profileDataFromUser(user: User): ProfileData {
  const metadata = user.user_metadata;
  const municipality =
    BOHOL_LOCATIONS.find(location => location === metadata.municipality) ?? null;

  return {
    fullName: typeof metadata.full_name === 'string' ? metadata.full_name : '',
    phone: typeof metadata.phone === 'string' ? metadata.phone : '',
    municipality,
  };
}

async function createProfile(userId: string, profile: ProfileData) {
  const { error } = await runSupabaseRequest(
    supabase.from('profiles').insert({
      id: userId,
      full_name: profile.fullName || null,
      phone: profile.phone || null,
      municipality: profile.municipality,
      province: 'Bohol',
    }),
  );

  if (error) {
    throw new Error(
      `Your account was created, but your profile could not be saved: ${error.message}`,
    );
  }
}

async function ensureProfile(user: User) {
  const { data, error } = await runSupabaseRequest(
    supabase.from('profiles').select('id').eq('id', user.id).maybeSingle(),
  );

  if (error) {
    throw new Error(`Could not check your profile: ${error.message}`);
  }

  if (!data) {
    await createProfile(user.id, profileDataFromUser(user));
  }
}

export async function register(input: RegisterInput): Promise<RegisterResult> {
  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      data: {
        full_name: input.fullName.trim(),
        phone: input.phone.trim(),
        municipality: input.municipality,
      },
    },
  });

  if (error) {
    throw error;
  }

  if (!data.user) {
    throw new Error('Registration did not return a user. Please try again.');
  }

  if (data.session) {
    await createProfile(data.user.id, {
      fullName: input.fullName.trim(),
      phone: input.phone.trim(),
      municipality: input.municipality,
    });

    return { confirmationRequired: false, session: data.session };
  }

  return { confirmationRequired: true, session: null };
}

export async function login(email: string, password: string): Promise<Session> {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    throw error;
  }

  if (!data.session) {
    throw new Error('Login succeeded without an active session. Please try again.');
  }

  await ensureProfile(data.user);
  return data.session;
}

export async function logout(): Promise<void> {
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw error;
  }
}

export async function getCurrentSession(): Promise<Session | null> {
  const stored = await readStoredSession();
  if (stored) {
    return stored;
  }
  const { data, error } = await withRequestTimeout(supabase.auth.getSession());

  if (error) {
    throw error;
  }

  return data.session;
}

export function subscribeToAuthChanges(
  callback: (event: AuthChangeEvent, session: Session | null) => void,
) {
  return supabase.auth.onAuthStateChange(callback).data.subscription;
}

export function startAuthAutoRefresh() {
  supabase.auth.startAutoRefresh();
}

export function stopAuthAutoRefresh() {
  supabase.auth.stopAutoRefresh();
}
