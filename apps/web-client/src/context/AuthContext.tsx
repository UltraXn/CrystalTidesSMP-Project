/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useState,
  useContext,
  useEffect,
  useEffectEvent,
  useMemo,
  useCallback,
  useRef,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../services/supabaseClient';
import { closeAdminSession, hasAdminSession } from '../services/adminAuth';
import { markSessionChanged } from '../services/sessionScope';
import { API_URL } from '../utils/apiConfig';
import { isStaff } from '../utils/roleUtils';
import { User, Provider, AuthResponse, OAuthResponse } from '@supabase/supabase-js';

export interface TrustedProfile {
  id?: string;
  role: string;
  username: string | null;
  avatar_url: string | null;
  medals?: (string | number)[];
  reputation?: number;
}

export interface AuthContextType {
  user: User | null;
  profile: TrustedProfile | null;
  refreshProfile: () => Promise<void>;
  login: (email: string, password: string) => Promise<AuthResponse['data']>;
  loginWithProvider: (provider: Provider) => Promise<OAuthResponse['data']>;
  logout: () => Promise<void>;
  register: (
    email: string,
    password: string,
    metadata?: Record<string, unknown>,
  ) => Promise<AuthResponse['data']>;
  updateUser: (data: Record<string, unknown>) => Promise<User | undefined>;
  loading: boolean;
}

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  return useContext(AuthContext) as AuthContextType;
};

async function fetchTrustedProfile(userId: string): Promise<TrustedProfile | null> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, role, username, avatar_url, medals, reputation')
      .eq('id', userId)
      .maybeSingle();

    if (error || !data) {
      if (error) console.error('fetchTrustedProfile error:', error);
      return null;
    }
    return {
      id: data.id,
      role: data.role || 'user',
      username: data.username ?? null,
      avatar_url: data.avatar_url ?? null,
      medals: Array.isArray(data.medals) ? data.medals : [],
      reputation: typeof data.reputation === 'number' ? data.reputation : 0,
    };
  } catch (err) {
    console.error('fetchTrustedProfile exception:', err);
    return null;
  }
}

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<TrustedProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();
  const currentUserId = useRef<string | null>(null);

  /**
   * Every change of `user` goes through here. When one account replaces another, or
   * signs out, nothing it loaded may stay: neither the cache nor the profile.
   * Supabase repeats SIGNED_IN on tab focus and refreshes tokens; the id tells those apart.
   */
  const applyUser = useCallback(
    (nextUser: User | null) => {
      const previousId = currentUserId.current;
      const nextId = nextUser?.id ?? null;
      currentUserId.current = nextId;
      if (previousId !== null && previousId !== nextId) {
        markSessionChanged();
        queryClient.clear();
        setProfile(null);
      }
      setUser(nextUser);
    },
    [queryClient],
  );

  /** Loads the profile, and drops it if the account changed in the meantime. */
  const loadProfile = useCallback(async (userId: string) => {
    const prof = await fetchTrustedProfile(userId);
    if (currentUserId.current === userId) setProfile(prof);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      return;
    }
    await loadProfile(user.id);
  }, [user, loadProfile]);

  useEffect(() => {
    let mounted = true;

    // 1. Obtener sesión local inicial sin colgar el arranque
    supabase.auth
      .getSession()
      .then(async ({ data: { session } }) => {
        if (!mounted) return;
        const initialUser = session?.user ?? null;
        applyUser(initialUser);
        if (initialUser) {
          await loadProfile(initialUser.id);
          if (mounted) setLoading(false);
        } else {
          setProfile(null);
          setLoading(false);
        }
      })
      .catch((error) => {
        console.error('Error verificando sesión:', error);
        if (mounted) setLoading(false);
      });

    // 2. Escuchar cambios de estado difiriendo llamadas asíncronas para evitar deadlocks de locks
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      applyUser(nextUser);
      if (nextUser) {
        setTimeout(async () => {
          if (!mounted) return;
          await loadProfile(nextUser.id);
          if (mounted) setLoading(false);
        }, 0);
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [applyUser, loadProfile]);

  // 3. Revalidación Inteligente (Móvil/Tab Focus)
  // Cuando el usuario vuelve a la pestaña, verificamos si sus permisos cambiaron en el servidor.
  const handleFocus = useEffectEvent(async () => {
    if (document.visibilityState === 'visible') {
      const userIdAtFocus = currentUserId.current;
      try {
        const {
          data: { user: freshUser },
        } = await supabase.auth.getUser();
        // An answer that arrives after signing out must not bring the account back.
        if (freshUser && currentUserId.current === userIdAtFocus) {
          applyUser(freshUser);
          await loadProfile(freshUser.id);
        }
      } catch (error) {
        console.warn('Error revalidando sesión en foco:', error);
      }
    }
  });

  useEffect(() => {
    const onFocus = () => void handleFocus();
    window.addEventListener('visibilitychange', onFocus);
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('visibilitychange', onFocus);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  // 4. Auto-Sync Discord Username logic removed to prevent overwriting user preferences.
  // The user should manually set their name if they want it to match Discord.

  // Función de Login
  const login = useCallback(
    async (email: string, password: string): Promise<AuthResponse['data']> => {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        // Report Security Alert (Fire and forget)
        fetch(`${API_URL}/logs/security/report`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            details: error.message,
          }),
        }).catch(console.error); // Ignore reporting errors

        throw error;
      }
      return data;
    },
    [],
  );

  // Función de Logout
  const logout = useCallback(async () => {
    try {
      // Before signing out: the server only listens to an open session.
      // Whoever lost the role after verifying still has the cookie.
      if (isStaff(profile) || hasAdminSession()) await closeAdminSession();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error) {
      console.error('Error signing out:', error);
    } finally {
      applyUser(null);
      setProfile(null);
    }
  }, [applyUser, profile]);

  // Función extra: Registro (Opcional, pero útil tenerla lista)
  const register = useCallback(
    async (
      email: string,
      password: string,
      metadata: Record<string, unknown> = {},
    ): Promise<AuthResponse['data']> => {
      // Ensure we send the correct production URL if we are not on localhost (forcing HTTPS for prod)
      const productionUrl = 'https://crystaltidessmp.net/login';
      const redirectUrl = window.location.hostname.includes('localhost')
        ? window.location.origin + '/login'
        : productionUrl;

      if (import.meta.env.DEV) {
        console.log('Registering with Email Redirect:', redirectUrl);
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: metadata,
          emailRedirectTo: redirectUrl,
        },
      });
      if (error) throw error;
      return data;
    },
    [],
  );

  const loginWithProvider = useCallback(
    async (provider: Provider): Promise<OAuthResponse['data']> => {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: provider,
        options: {
          redirectTo: window.location.origin + '/account',
        },
      });
      if (error) throw error;
      return data;
    },
    [],
  );

  const updateUser = useCallback(
    async (data: Record<string, unknown>): Promise<User | undefined> => {
      const {
        data: { user: updatedUser },
        error,
      } = await supabase.auth.updateUser({
        data: data,
      });
      if (error) throw error;
      // Solo actualizamos el estado si tenemos un usuario válido de vuelta
      if (updatedUser) {
        if (updatedUser.id === currentUserId.current) applyUser(updatedUser);
        return updatedUser;
      }
    },
    [applyUser],
  );

  const value = useMemo(
    () => ({
      user,
      profile,
      refreshProfile,
      login,
      loginWithProvider,
      logout,
      register,
      updateUser,
      loading,
    }),
    [
      user,
      profile,
      refreshProfile,
      loading,
      login,
      loginWithProvider,
      logout,
      register,
      updateUser,
    ],
  );

  return <AuthContext.Provider value={value}>{!loading && children}</AuthContext.Provider>;
};
