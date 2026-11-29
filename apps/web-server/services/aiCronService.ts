import cron from 'node-cron';
import { generateNewspaperEdition, type GeneratedNewspaperEdition } from './newspaperService.js';
import { generateDailyQuests, type DailyQuestItem } from './questService.js';
import { generateAIBossPoll } from './aiPollService.js';
import {
  getUtcDateRunKey,
  getUtcIsoWeekRunKey,
  runIdempotentJob,
  type IdempotentJobResult,
} from './backgroundJobService.js';

export interface DailyPipelineResult {
  newspaper: GeneratedNewspaperEdition;
  questsCount: number;
  quests: DailyQuestItem[];
}

/**
 * Ejecuta el pipeline diario completo de Inteligencia Artificial (Noticiero + Misiones Diarias)
 * protegido por lock distribuido en `background_jobs` (`FOR UPDATE SKIP LOCKED`).
 */
export async function executeDailyAIPipeline(
  customRunKey?: string,
): Promise<IdempotentJobResult<DailyPipelineResult>> {
  const runKey = customRunKey ?? `daily_pipeline:${getUtcDateRunKey()}`;
  console.log(`⏰ Ejecutando Pipeline Diario de Inteligencia Artificial (${runKey})...`);

  const jobResult = await runIdempotentJob('daily_pipeline', runKey, async () => {
    const newspaper = await generateNewspaperEdition();
    console.log(`📰 Noticiero Amarillista Edición #${newspaper.issue_number} completado.`);

    const quests = await generateDailyQuests();
    console.log(`🎲 ${quests.length} Misiones Diarias del Dungeon Master completadas.`);

    return {
      newspaper,
      questsCount: quests.length,
      quests,
    };
  });

  if (!jobResult.claimed) {
    console.log(`⏭️ Pipeline diario (${runKey}) ya reclamado o completado; omitiendo duplicado.`);
  } else if (jobResult.outcome === 'failed') {
    console.error(`❌ Error en Pipeline Diario (${runKey}):`, jobResult.error);
  } else {
    console.log('✅ Pipeline Diario de Inteligencia Artificial finalizado con éxito.');
  }

  return jobResult;
}

/**
 * Ejecuta la generación semanal de Encuesta de Jefes protegida por `background_jobs`.
 */
export async function executeBossPollJob(
  customRunKey?: string,
): Promise<IdempotentJobResult<Awaited<ReturnType<typeof generateAIBossPoll>>>> {
  const runKey = customRunKey ?? `boss_poll:${getUtcIsoWeekRunKey()}`;
  return runIdempotentJob('boss_poll', runKey, async () => {
    const result = await generateAIBossPoll();
    if (!result.success) {
      throw new Error('Boss poll generation failed');
    }
    return result;
  });
}

/**
 * Inicia tareas programadas locales (respaldo legacy; en producción usar Cloud Scheduler -> POST /api/ai/internal/run-pipeline).
 */
export function startAICronJobs(): void {
  cron.schedule('0 0 * * *', () => {
    executeDailyAIPipeline().catch(console.error);
  });

  cron.schedule('0 18 * * 5', () => {
    console.log('🗳️ [Viernes 18:00 UTC] Generando Encuesta Comunitaria Semanal de Jefes Supremos...');
    executeBossPollJob().catch(console.error);
  });

  console.log('📅 CronJobs de Inteligencia Artificial activados (Diario 00:00 UTC + Viernes 18:00 UTC).');
}
