import React, { createContext, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { crossPlatformAlert } from '../utils/alert';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';

// Required for web browser auth session to complete properly
WebBrowser.maybeCompleteAuthSession();

interface Profile {
  id: string;
  username: string;
  favourite_team_id?: string;
  followed_team_ids?: string[];
  notification_prefs?: Record<string, boolean>;
  email_prefs?: Record<string, boolean>;
  onboarding_complete?: boolean;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  profile: Profile | null;
  signUp: (email: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithApple: () => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Record<string, unknown>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession()
      .then(({ data: { session } }) => {
        setSession(session);
        setUser(session?.user ?? null);
        if (session?.user) fetchProfile(session.user.id);
      })
      .catch((e) => {
        console.warn('Auth getSession failed:', e?.message);
      })
      .finally(() => {
        setLoading(false);
      });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
        ensureProfile(session.user);
      } else {
        setProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function fetchProfile(userId: string) {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      setProfile(data);
    } catch (e: any) {
      console.warn('fetchProfile failed:', e?.message);
      setProfile(null);
    }
  }

  /** Auto-create profile row after OAuth login if one doesn't exist */
  async function ensureProfile(authUser: User) {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', authUser.id)
        .maybeSingle();

      if (!data) {
        const username =
          authUser.user_metadata?.full_name ||
          authUser.user_metadata?.name ||
          authUser.email?.split('@')[0] ||
          'User';

        await supabase.from('profiles').insert({
          id: authUser.id,
          username,
        });
      }
    } catch {
      // Non-fatal — profile might already exist
    }
  }

  async function handleSignUp(email: string, password: string) {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    if (data.user) {
      try {
        await supabase.from('profiles').insert({
          id: data.user.id,
          username: email.split('@')[0],
        });
      } catch {
        // Profile creation may fail if row already exists — non-fatal
      }
    }
  }

  async function handleSignIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }

  async function handleSignInWithGoogle() {
    try {
      const redirectUrl = AuthSession.makeRedirectUri({
        path: 'auth/callback',
      });

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          skipBrowserRedirect: true,
        },
      });

      if (error) throw error;
      if (!data.url) throw new Error('No OAuth URL returned');

      // Open the OAuth URL in the system browser
      const result = await WebBrowser.openAuthSessionAsync(
        data.url,
        redirectUrl,
      );

      if (result.type === 'success' && result.url) {
        // Extract tokens from the callback URL
        const url = new URL(result.url);
        // Supabase returns tokens as URL fragment (#access_token=...&refresh_token=...)
        const params = new URLSearchParams(
          url.hash ? url.hash.substring(1) : url.search.substring(1),
        );
        const accessToken = params.get('access_token');
        const refreshToken = params.get('refresh_token');

        if (accessToken && refreshToken) {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (sessionError) throw sessionError;
        }
      }
    } catch (e: any) {
      if (e?.message?.includes('cancelled') || e?.message?.includes('dismiss')) {
        return; // User cancelled — not an error
      }
      throw e;
    }
  }

  async function handleSignInWithApple() {
    if (Platform.OS !== 'ios') {
      crossPlatformAlert('Apple Sign In', 'Apple Sign In is only available on iOS devices.');
      return;
    }

    try {
      // Dynamic import to avoid crashing on Android
      const AppleAuthentication = require('expo-apple-authentication');
      const Crypto = require('expo-crypto');

      const nonce = Crypto.randomUUID();

      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce,
      });

      if (!credential.identityToken) {
        throw new Error('No identity token returned from Apple');
      }

      const { error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: credential.identityToken,
        nonce,
      });

      if (error) throw error;
    } catch (e: any) {
      if (e?.code === 'ERR_REQUEST_CANCELED') {
        return; // User cancelled
      }
      throw e;
    }
  }

  async function handleSignOut() {
    try {
      await supabase.auth.signOut();
    } catch (e: any) {
      console.warn('signOut failed:', e?.message);
    }
  }

  async function handleUpdateProfile(updates: Record<string, unknown>) {
    if (!user) return;
    const { error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id);
    if (error) throw error;
    setProfile((prev) => prev ? { ...prev, ...updates } as Profile : null);
  }

  return (
    <AuthContext.Provider value={{
      user, session, loading, profile,
      signUp: handleSignUp,
      signIn: handleSignIn,
      signInWithGoogle: handleSignInWithGoogle,
      signInWithApple: handleSignInWithApple,
      signOut: handleSignOut,
      updateProfile: handleUpdateProfile,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
