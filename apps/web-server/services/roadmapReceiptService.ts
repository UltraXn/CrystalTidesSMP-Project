import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import supabase from '../config/supabaseClient.js';

/** Receipt stored by open_roadmap_claim (20261221_roadmap_reward_delivery.sql). */
export interface RoadmapClaim {
  delivery_id: string;
  user_id: string;
  claim_day: number;
  reward_type: string;
  coins: number;
  spin_tier: string | null;
  spin_count: number;
  used_shield: boolean;
  streak_shields: number;
  prestige_level: number;
  unlocked_achievements: string[];
  status: 'pending' | 'completed';
  balance_after: number | null;
}

export interface DeliveryRow extends RowDataPacket {
  destination: 'linked' | 'profile' | 'tokens';
  balance_after: number | null;
}

export async function fetchPendingClaims(userId: string): Promise<RoadmapClaim[]> {
  const { data, error } = await supabase
    .from('roadmap_reward_claims')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'pending')
    .order('claim_number', { ascending: true });
  if (error) throw error;
  return data as RoadmapClaim[];
}

export async function callClaimFunction<T>(
  name: string,
  args: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data as T;
}

export const completeClaim = (
  claim: RoadmapClaim,
  { destination, balance_after }: Pick<DeliveryRow, 'destination' | 'balance_after'>,
): Promise<RoadmapClaim> =>
  callClaimFunction('complete_roadmap_claim', {
    p_user_id: claim.user_id,
    p_delivery_id: claim.delivery_id,
    p_destination: destination,
    p_balance_after: balance_after,
  });

/**
 * Pays the claims already decided for the user's profile. Their coins have to be
 * there before anyone moves the profile balance somewhere else.
 */
export async function payProfileClaims(conn: PoolConnection, userId: string): Promise<void> {
  for (const claim of await fetchPendingClaims(userId)) {
    const [rows] = await conn.execute<DeliveryRow[]>(
      'SELECT destination, balance_after FROM roadmap_reward_deliveries WHERE delivery_id = ? LOCK IN SHARE MODE',
      [claim.delivery_id],
    );
    if (rows[0]?.destination === 'profile') await completeClaim(claim, rows[0]);
  }
}
