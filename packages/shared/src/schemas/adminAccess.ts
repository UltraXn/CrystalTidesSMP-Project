import { z } from 'zod';
import { permissionSchema } from '../permissions.js';
import { successResponseSchema } from './contracts.js';
import { userRoleSchema } from './user.js';

/** Answer of GET /api/admin/access. */
export const adminAccessSchema = z.object({
  role: userRoleSchema,
  permissions: z.array(permissionSchema),
  mfaVerified: z.literal(true),
  /** ISO 8601, UTC. */
  expiresAt: z.iso.datetime(),
});
export type AdminAccess = z.infer<typeof adminAccessSchema>;

export const adminAccessResponseSchema = successResponseSchema(adminAccessSchema);
