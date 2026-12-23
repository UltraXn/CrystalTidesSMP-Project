export {};

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        username?: string;
        role: string;
        email?: string;
        avatar_url?: string;
        minecraft_uuid?: string;
        /** Supabase session the bearer belongs to. */
        session_id?: string;
        /**
         * True only when Supabase confirmed the session and the role in this request.
         * Identities that come from the cache do not have it: they cannot use a permission.
         */
        revalidated?: true;
        app_metadata?: {
          two_factor_enabled?: boolean;
          two_factor_secret?: string;
          [key: string]: unknown;
        };
      };
    }
  }
}
