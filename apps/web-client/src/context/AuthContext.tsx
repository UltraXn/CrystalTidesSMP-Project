/* eslint-disable react-refresh/only-export-components */
import { createContext, useState, useContext, useEffect, useMemo, useCallback } from 'react';
import { supabase } from '../services/supabaseClient';
import { clearAdminToken } from '../services/adminAuth';
import { API_URL } from '../utils/apiConfig';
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

  const refreshProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      return;
    }
    const prof = await fetchTrustedProfile(user.id);
    setProfile(prof);
  }, [user]);

  useEffect(() => {
    let mounted = true;

    // 1. Obtener sesión local inicial sin colgar el arranque
    supabase.auth
      .getSession()
      .then(async ({ data: { session } }) => {
        if (!mounted) return;
        const initialUser = session?.user ?? null;
        setUser(initialUser);
        if (initialUser) {
          const prof = await fetchTrustedProfile(initialUser.id);
          if (mounted) {
            setProfile(prof);
            setLoading(false);
          }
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
      setUser(nextUser);
      if (nextUser) {
        setTimeout(async () => {
          if (!mounted) return;
          const prof = await fetchTrustedProfile(nextUser.id);
          if (mounted) {
            setProfile(prof);
            setLoading(false);
          }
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
  }, []);

  // 3. Revalidación Inteligente (Móvil/Tab Focus)
  // Cuando el usuario vuelve a la pestaña, verificamos si sus permisos cambiaron en el servidor.
  useEffect(() => {
    const handleFocus = async () => {
      if (document.visibilityState === 'visible') {
        try {
          const {
            data: { user: freshUser },
          } = await supabase.auth.getUser();
          if (freshUser) {
            setUser(freshUser);
            const prof = await fetchTrustedProfile(freshUser.id);
            setProfile(prof);
          }
        } catch (error) {
          console.warn('Error revalidando sesión en foco:', error);
        }
      }
    };

    window.addEventListener('visibilitychange', handleFocus);
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('visibilitychange', handleFocus);
      window.removeEventListener('focus', handleFocus);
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
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error) {
      console.error('Error signing out:', error);
    } finally {
      clearAdminToken();
      setUser(null);
      setProfile(null);
    }
  }, []);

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
        setUser(updatedUser);
        return updatedUser;
      }
    },
    [],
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
