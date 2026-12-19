import { API_URL } from '../utils/apiConfig';
import { getAuthHeaders } from './adminAuth';
import { supabase } from './supabaseClient';

export const sendDiscordLog = async (
  title: string,
  message: string,
  level: 'info' | 'warn' | 'error' | 'success' | 'action' = 'info',
) => {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const res = await fetch(`${API_URL}/logs`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(session?.access_token ?? null),
      },
      body: JSON.stringify({ title, message, level }),
    });
    if (!res.ok) {
      console.error('Failed to send log:', res.status);
    }
  } catch (error) {
    console.error('Failed to send log to Discord Bot:', error);
  }
};
