import { z } from 'zod';

/**
 * Names of the actions the admin panel protects. Which role holds each one lives only in
 * the server (authorizationService.ts): clients ask GET /api/admin/access.
 */
export const PERMISSIONS = [
  'panel.access',
  'tickets.manage',
  'moderation.manage',
  'news.manage',
  'users.read',
  'rewards.manage',
  'donations.manage',
  'audit.read',
  'settings.write',
  'console.execute',
  'roles.assign',
] as const;

export const permissionSchema = z.enum(PERMISSIONS);
export type Permission = z.infer<typeof permissionSchema>;
