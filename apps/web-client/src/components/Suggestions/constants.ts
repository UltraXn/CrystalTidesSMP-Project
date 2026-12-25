export const API_URL = import.meta.env.VITE_API_URL || '/api';
export const DEFAULT_AVATAR = 'https://mc-heads.net/avatar/Steeve/64';
export const SELECT_OPTION_CLASS = 'bg-[#0a0a0a]';
export const JSON_HEADERS = { 'Content-Type': 'application/json' };

export const QUERY_KEYS = {
  ACTIVE_POLL: ['activePoll'] as const,
  SUGGESTIONS: ['suggestions'] as const,
};
