import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Supabase URL or Key missing in environment variables');
}

// A stalled database (PostgREST) call would keep whatever its caller holds, such
// as a user's gacha roll lock, forever. Storage and auth calls (large admin
// uploads) keep no limit, and a caller's own signal wins.
export const REST_DEADLINE_MS = 15_000;

const urlOf = (input: string | URL | Request): string => {
  if (typeof input === 'string') return input;
  return input instanceof URL ? input.href : input.url;
};

export const fetchWithRestDeadline: typeof fetch = (input, init) => {
  const url = urlOf(input);
  if (init?.signal || !url.includes('/rest/v1/')) return fetch(input, init);
  return fetch(input, { ...init, signal: AbortSignal.timeout(REST_DEADLINE_MS) });
};

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
  global: { fetch: fetchWithRestDeadline },
});

export default supabase;
