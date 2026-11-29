import crypto from 'node:crypto';
import { supabase } from './ragService.js';

export type BackgroundJobOutcome = 'executed' | 'skipped_duplicate' | 'failed';

export interface IdempotentJobResult<T> {
  claimed: boolean;
  outcome: BackgroundJobOutcome;
  jobId?: number;
  runKey: string;
  data?: T;
  error?: string;
}

interface ClaimBackgroundJobRow {
  claimed: boolean;
  job_id: number;
  current_status: string;
}

export function getUtcDateRunKey(date = new Date()): string {
  return date.toISOString().split('T')[0];
}

export function getUtcIsoWeekRunKey(date = new Date()): string {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * Reclama atómicamente un job en PostgreSQL mediante `claim_background_job` (FOR UPDATE SKIP LOCKED).
 * Garantiza que dos disparos simultáneos de Cloud Scheduler ejecuten la tarea como máximo una vez.
 */
export async function runIdempotentJob<T>(
  jobType: string,
  runKey: string,
  handler: () => Promise<T>,
  staleAfterSeconds = 600,
): Promise<IdempotentJobResult<T>> {
  const workerId = `${process.env.K_REVISION ?? 'local'}:${crypto.randomUUID()}`;

  const { data: claimRows, error: claimErr } = await supabase.rpc('claim_background_job', {
    p_job_type: jobType,
    p_run_key: runKey,
    p_worker_id: workerId,
    p_stale_after_seconds: staleAfterSeconds,
  });

  if (claimErr) {
    throw new Error(`Failed to claim background job ${jobType}:${runKey}: ${claimErr.message}`);
  }

  const claim = (Array.isArray(claimRows) ? claimRows[0] : claimRows) as
    | ClaimBackgroundJobRow
    | undefined;

  if (!claim?.claimed) {
    return {
      claimed: false,
      outcome: 'skipped_duplicate',
      jobId: claim?.job_id,
      runKey,
    };
  }

  try {
    const result = await handler();
    await supabase.rpc('complete_background_job', {
      p_job_id: claim.job_id,
      p_worker_id: workerId,
      p_result: (result ?? {}) as Record<string, unknown>,
    });

    return {
      claimed: true,
      outcome: 'executed',
      jobId: claim.job_id,
      runKey,
      data: result,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    await supabase.rpc('fail_background_job', {
      p_job_id: claim.job_id,
      p_worker_id: workerId,
      p_error: message.slice(0, 1000),
    });

    return {
      claimed: true,
      outcome: 'failed',
      jobId: claim.job_id,
      runKey,
      error: message,
    };
  }
}
