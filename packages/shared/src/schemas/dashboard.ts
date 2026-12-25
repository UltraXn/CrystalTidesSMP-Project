import { z } from 'zod';
import { successResponseSchema } from './contracts.js';

/**
 * Answers behind the home of the admin panel. In all of them `null` means that nothing
 * measures it. Zero and an empty list are readings, and a source that fails is an HTTP error.
 */

/** Answer of GET /api/server/resources. Whether the server is up is up to the probe. */
export const serverResourcesSchema = z.object({
  /** Percentage. */
  cpu: z.number().nullable(),
  /** Megabytes. */
  memory: z.object({ current: z.number(), limit: z.number() }).nullable(),
});
export type ServerResources = z.infer<typeof serverResourcesSchema>;

export const serverResourcesResponseSchema = successResponseSchema(serverResourcesSchema);

export const staffPresenceMemberSchema = z.object({
  username: z.string(),
  avatar: z.string(),
  role: z.string(),
  role_image: z.string().optional(),
  login_time: z.number().nullable(),
  mc_status: z.string(),
  discord_status: z.string(),
});
export type StaffPresenceMember = z.infer<typeof staffPresenceMemberSchema>;

/** Answer of GET /api/server/staff. An empty list means that nobody is connected. */
export const staffPresenceSchema = z.object({
  members: z.array(staffPresenceMemberSchema).nullable(),
});
export type StaffPresence = z.infer<typeof staffPresenceSchema>;

export const staffPresenceResponseSchema = successResponseSchema(staffPresenceSchema);

/** Answer of GET /api/tickets/stats. */
export const ticketStatsSchema = z.object({ open: z.number(), urgent: z.number() });
export type TicketStats = z.infer<typeof ticketStatsSchema>;

export const ticketStatsResponseSchema = successResponseSchema(ticketStatsSchema);

/** What the panel reads of GET /api/donations/stats, which answers without the envelope. */
export const donationStatsSchema = z.object({
  /** Dollars, with two decimals. */
  currentMonth: z.string().regex(/^-?\d+\.\d{2}$/),
  /** `null` when the previous month had no income to compare with. */
  percentChange: z.number().nullable(),
  /** Donations ever registered, in any currency. */
  count: z.number(),
});
export type DonationStats = z.infer<typeof donationStatsSchema>;
