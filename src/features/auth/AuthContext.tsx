import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase/client';
import {
  cacheProfileLocally,
  clearCachedProfileLocally,
  getCachedProfileLocally,
} from '../../lib/offline/profileCache';
import type { ProfileUpdatePayload, UserProfile } from '../../types/profile';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isOfflineFallback: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (updates: ProfileUpdatePayload) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOfflineFallback, setIsOfflineFallback] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadProfileForUser = useCallback(async (activeUser: User) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', activeUser.id)
        .maybeSingle();

      if (error) {
        throw error;
      }

      if (data) {
        const loaded = data as UserProfile;
        setProfile(loaded);
        setIsOfflineFallback(false);
        await cacheProfileLocally(loaded);
        return;
      }

      // If trigger did not create the row yet, create the owned profile row explicitly.
      const fallbackInsert: UserProfile = {
        id: activeUser.id,
        email: activeUser.email ?? null,
        full_name:
          (activeUser.user_metadata?.full_name as string | undefined) ??
          (activeUser.user_metadata?.name as string | undefined) ??
          null,
        student_number: null,
        school: null,
        academic_level: null,
        department: null,
        high_school_track: null,
        year_level: null,
        animal_avatar: 'none',
        theme_mode: 'minimalist',
        accent_color: '#2563EB',
        dynamic_character_id: null,
        language: 'en',
        onboarding_completed: false,
      };

      const { data: inserted, error: insertError } = await supabase
        .from('profiles')
        .upsert(fallbackInsert, { onConflict: 'id' })
        .select('*')
        .single();

      if (insertError) {
        throw insertError;
      }

      const created = inserted as UserProfile;
      setProfile(created);
      setIsOfflineFallback(false);
      await cacheProfileLocally(created);
    } catch {
      const cached = await getCachedProfileLocally(activeUser.id);
      if (cached) {
        setProfile(cached);
        setIsOfflineFallback(true);
      } else {
        setAuthError('Unable to load your profile. Check your connection and try again.');
      }
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    async function initSession() {
      setLoading(true);
      setAuthError(null);
      try {
        const {
          data: { session: currentSession },
          error,
        } = await supabase.auth.getSession();

        if (error) {
          throw error;
        }

        if (!mounted) return;
        setSession(currentSession);

        if (currentSession?.user) {
          await loadProfileForUser(currentSession.user);
        } else {
          setProfile(null);
        }
      } catch (err) {
        if (!mounted) return;
        setAuthError(err instanceof Error ? err.message : 'Session recovery failed.');
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    void initSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession?.user) {
        void loadProfileForUser(nextSession.user);
      } else {
        setProfile(null);
        setIsOfflineFallback(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfileForUser]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    // Google sign-in only requests basic identity scopes; Classroom & Drive remain separate flows.
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });
    if (error) {
      setAuthError(error.message);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    const currentUserId = session?.user?.id;
    const { error } = await supabase.auth.signOut();
    if (error) {
      setAuthError(error.message);
      return;
    }
    if (currentUserId) {
      await clearCachedProfileLocally(currentUserId);
    }
    setSession(null);
    setProfile(null);
  }, [session?.user?.id]);

  const refreshProfile = useCallback(async () => {
    if (!session?.user) return;
    await loadProfileForUser(session.user);
  }, [loadProfileForUser, session?.user]);

  const updateProfile = useCallback(
    async (updates: ProfileUpdatePayload): Promise<{ error: string | null }> => {
      if (!session?.user) {
        return { error: 'Not authenticated.' };
      }

      const { data, error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', session.user.id)
        .select('*')
        .single();

      if (error) {
        return { error: error.message };
      }

      const updated = data as UserProfile;
      setProfile(updated);
      setIsOfflineFallback(false);
      await cacheProfileLocally(updated);
      return { error: null };
    },
    [session?.user]
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        loading,
        isOfflineFallback,
        authError,
        signInWithGoogle,
        signOut,
        refreshProfile,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
