import { supabase } from './supabaseClient';

const API_URL = import.meta.env.VITE_API_URL || '/api';

/**
 * Public ID of the application registered in Azure, the same one Launcher Lite uses. Microsoft
 * only redeems a code for the application that asked for it, so MICROSOFT_CLIENT_ID of the API
 * must have this value (docs/operations/MICROSOFT_LINKING.md).
 */
export const MS_CLIENT_ID = '3974b918-cd84-4d60-8955-2ad65234d16b';

export interface MicrosoftDeviceCode {
  user_code: string;
  device_code: string;
  verification_uri: string;
  interval: number;
  expires_in: number;
  isLive?: boolean;
}

/** One attempt to sign in. Both secrets stay in this page. */
export interface MicrosoftSignIn {
  popup: Window;
  /** Microsoft returns it with the answer, which proves the answer is for this attempt. */
  state: string;
  /** PKCE (RFC 7636): without it, nobody can use the code of this attempt. */
  codeVerifier: string;
}

export type MicrosoftAnswer = { code: string } | { error: string };

export const getRedirectUri = (): string => {
  return `${window.location.origin}/ms-callback.html`;
};

const toBase64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');

const randomToken = (): string => toBase64Url(crypto.getRandomValues(new Uint8Array(32)));

export const createCodeChallenge = async (codeVerifier: string): Promise<string> => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codeVerifier));
  return toBase64Url(new Uint8Array(digest));
};

/** Opens the sign-in page of Microsoft, or returns null if the browser blocked the popup. */
export const startMicrosoftSignIn = async (): Promise<MicrosoftSignIn | null> => {
  const width = 520;
  const height = 650;
  const left = window.screenX + (window.outerWidth - width) / 2;
  const top = window.screenY + (window.outerHeight - height) / 2;

  // Before any await: browsers only allow a popup in response to the click.
  const popup = window.open(
    'about:blank',
    'MicrosoftLoginPopup',
    `width=${width},height=${height},top=${top},left=${left},status=no,resizable=yes,scrollbars=yes`,
  );
  if (!popup) return null;

  const state = randomToken();
  const codeVerifier = randomToken();
  try {
    const query = new URLSearchParams({
      client_id: MS_CLIENT_ID,
      response_type: 'code',
      redirect_uri: getRedirectUri(),
      scope: 'XboxLive.SignIn XboxLive.offline_access',
      prompt: 'select_account',
      state,
      code_challenge: await createCodeChallenge(codeVerifier),
      code_challenge_method: 'S256',
    });
    popup.location.replace(
      `https://login.microsoftonline.com/consumers/oauth2/v2.0/authorize?${query}`,
    );
    return { popup, state, codeVerifier };
  } catch (error) {
    popup.close();
    throw error;
  }
};

/** The answer of ms-callback.html to the attempt with this `state`; null for any other message. */
export const readMicrosoftAnswer = (
  { origin, data }: Pick<MessageEvent<unknown>, 'origin' | 'data'>,
  state: string,
): MicrosoftAnswer | null => {
  if (origin !== window.location.origin || typeof data !== 'object' || data === null) return null;

  const message = data as { type?: unknown; code?: unknown; error?: unknown; state?: unknown };
  if (message.state !== state) return null;
  if (message.type === 'MS_AUTH_CODE' && typeof message.code === 'string') {
    return { code: message.code };
  }
  return message.type === 'MS_AUTH_ERROR' ? { error: String(message.error) } : null;
};

/** The API redeems the code and stores the link of the Minecraft account Microsoft confirms. */
export const exchangeMicrosoftAuthCode = async (
  code: string,
  codeVerifier: string,
): Promise<void> => {
  const session = (await supabase.auth.getSession()).data.session;
  if (!session?.access_token) {
    throw new Error('Error al completar la autenticación con Microsoft');
  }
  const res = await fetch(`${API_URL}/minecraft/link/ms-callback`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({ code, codeVerifier, redirectUri: getRedirectUri() }),
  });

  if (!res.ok) {
    const raw = await res.text();
    let message = 'Error al completar la autenticación con Microsoft';
    try {
      const errorData = JSON.parse(raw);
      if (typeof errorData?.error === 'string') message = errorData.error;
      else if (typeof errorData?.error?.message === 'string') message = errorData.error.message;
      else if (typeof errorData?.message === 'string') message = errorData.message;
    } catch {
      /* non-JSON response (e.g. 502 HTML page) */
    }
    throw new Error(message);
  }
};
