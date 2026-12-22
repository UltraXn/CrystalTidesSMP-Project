import { z } from 'zod';
import { permissionSchema } from '../permissions.js';
import { successResponseSchema } from './contracts.js';
import { USER_ROLES } from './user.js';

/** Reserved for GET /api/admin/access, which is not mounted yet. */
export const adminAccessSchema = z.object({
  role: z.enum(USER_ROLES),
  permissions: z.array(permissionSchema),
  mfaVerified: z.literal(true),
  /** ISO 8601, UTC. */
  expiresAt: z.iso.datetime(),
});
export type AdminAccess = z.infer<typeof adminAccessSchema>;

export const adminAccessResponseSchema = successResponseSchema(adminAccessSchema);
