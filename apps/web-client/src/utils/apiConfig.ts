/**
 * Resolved base URL for the backend API with a relative '/api' fallback
 * when VITE_API_URL is omitted at build time.
 */
export const API_URL: string = import.meta.env.VITE_API_URL || '/api';
