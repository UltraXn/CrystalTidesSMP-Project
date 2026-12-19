import {
  bossPollOutputSchema,
  type BossDifficultyTier,
  type BossMultiplier,
} from '@crystaltides/shared';
import { supabase, searchModKnowledge, type ModKnowledgeItem } from './ragService.js';
import { buildBossPollPrompt } from './prompts/bossPollPrompt.js';
import { generateResilientLLMResponse } from './llmFallbackPipeline.js';
import { createPoll } from './pollService.js';

const DISCORD_ANNOUNCEMENTS_WEBHOOK_URL =
  process.env.DISCORD_ANNOUNCEMENTS_WEBHOOK_URL ??
  process.env.DISCORD_NEWS_WEBHOOK_URL ??
  process.env.DISCORD_WEBHOOK_URL ??
  '';

const MULTIPLIER_BY_TIER: Record<BossDifficultyTier, BossMultiplier> = {
  STANDARD: '2.0x KC',
  ELITE: '2.5x KC',
  SUPREME: '3.0x KC',
};

const OFFICIAL_BOSS_IDS = new Set<string>([
  'cataclysm:ignis',
  'cataclysm:netherite_monstrosity',
  'cataclysm:the_leviathan',
  'cataclysm:ender_guardian',
  'cataclysm:maledictus',
  'mowziesmobs:frostmaw',
  'mowziesmobs:barako',
]);

export interface ResolvedBossPollOption {
  label: string;
  boss_id: string;
  multiplier: BossMultiplier;
}

export interface ResolvedBossPoll {
  title: string;
  question: string;
  closes_in_days: number;
  options: ResolvedBossPollOption[];
}

export function computeBossMultiplier(tier: BossDifficultyTier): BossMultiplier {
  return MULTIPLIER_BY_TIER[tier];
}

export function extractVerifiedBossIds(ragItems: ModKnowledgeItem[]): Set<string> {
  const allowed = new Set<string>(OFFICIAL_BOSS_IDS);
  for (const item of ragItems) {
    if (item.entity_type === 'boss' || item.entity_type === 'miniboss') {
      const metaId = item.metadata?.id;
      if (typeof metaId === 'string' && /^[a-z0-9_]+:[a-z0-9_]+$/.test(metaId.trim())) {
        allowed.add(metaId.trim());
      }
    }
  }
  return allowed;
}

function buildFallbackBossPoll(): ResolvedBossPoll {
  return {
    title: '⚔️ Votación Semanal: ¿A qué Jefe Supremo liberamos?',
    question:
      'Vota qué calamidad legendaria recibirá un multiplicador Flash Bounty este fin de semana:',
    closes_in_days: 3,
    options: [
      {
        label: '🔥 Ignis (Cataclysm) - 2.5x KC',
        boss_id: 'cataclysm:ignis',
        multiplier: computeBossMultiplier('ELITE'),
      },
      {
        label: "❄️ Frostmaw (Mowzie's Mobs) - 2.0x KC",
        boss_id: 'mowziesmobs:frostmaw',
        multiplier: computeBossMultiplier('STANDARD'),
      },
      {
        label: '🌊 The Leviathan (Cataclysm) - 3.0x KC',
        boss_id: 'cataclysm:the_leviathan',
        multiplier: computeBossMultiplier('SUPREME'),
      },
      {
        label: "👑 Barako (Mowzie's Mobs) - 2.0x KC",
        boss_id: 'mowziesmobs:barako',
        multiplier: computeBossMultiplier('STANDARD'),
      },
    ],
  };
}

function stripMultiplierSuffix(label: string): string {
  const dashIdx = Math.max(label.lastIndexOf('-'), label.lastIndexOf('–'));
  if (dashIdx > 0) {
    const suffix = label.slice(dashIdx + 1).trim().toLowerCase();
    if (/^\d/.test(suffix) && suffix.includes('x kc')) {
      return label.slice(0, dashIdx).trim();
    }
  }
  return label.trim();
}

export function validateAndBuildBossPoll(
  llmText: string,
  verifiedBossIds: Set<string>,
): ResolvedBossPoll {
  try {
    const firstOpen = llmText.indexOf('{');
    const lastClose = llmText.lastIndexOf('}');
    if (firstOpen === -1 || lastClose <= firstOpen) {
      return buildFallbackBossPoll();
    }

    const rawParsed: unknown = JSON.parse(llmText.slice(firstOpen, lastClose + 1));
    const parsed = bossPollOutputSchema.safeParse(rawParsed);
    if (!parsed.success) {
      console.warn('⚠️ Salida de encuesta de jefes rechazada por Zod; usando respaldo.');
      return buildFallbackBossPoll();
    }

    const seenBossIds = new Set<string>();
    const allBossesValid = parsed.data.options.every((opt) => {
      if (!verifiedBossIds.has(opt.boss_id) || seenBossIds.has(opt.boss_id)) {
        return false;
      }
      seenBossIds.add(opt.boss_id);
      return true;
    });

    if (!allBossesValid) {
      console.warn('⚠️ Encuesta de jefes contiene boss_id no verificado o duplicado; usando respaldo.');
      return buildFallbackBossPoll();
    }

    return {
      title: parsed.data.title,
      question: parsed.data.question,
      closes_in_days: parsed.data.closes_in_days,
      options: parsed.data.options.map((opt) => {
        const multiplier = computeBossMultiplier(opt.difficulty_tier);
        const cleanLabel = stripMultiplierSuffix(opt.label);
        return {
          label: `${cleanLabel} - ${multiplier}`,
          boss_id: opt.boss_id,
          multiplier,
        };
      }),
    };
  } catch {
    return buildFallbackBossPoll();
  }
}

async function fetchRagBossKnowledge(): Promise<ModKnowledgeItem[]> {
  try {
    const ragResults = await searchModKnowledge('bosses criaturas legendarias cataclysm mowzies', 6);
    if (Array.isArray(ragResults)) {
      return ragResults;
    }
  } catch {
    // Fallback a lista vacía -> catálogo base
  }
  return [];
}

function formatRagBossContext(ragItems: ModKnowledgeItem[]): string {
  if (ragItems.length > 0) {
    return ragItems
      .map((r) => `[${r.entity_name} (${r.mod_id})] ${JSON.stringify(r.metadata)}`)
      .join('\n');
  }
  return 'Jefes oficiales: cataclysm:ignis, cataclysm:netherite_monstrosity, cataclysm:the_leviathan, mowziesmobs:frostmaw, mowziesmobs:barako';
}

async function fetchRecentKillsSummary(): Promise<string> {
  const defaultSummary = 'Sin actividad reciente de caza contra jefes.';
  try {
    const threeDaysAgo = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();
    const { data: kills } = await supabase
      .from('ai_event_stream')
      .select('player_uuid, details, created_at')
      .eq('event_type', 'boss_fight_kill')
      .gte('created_at', threeDaysAgo)
      .order('created_at', { ascending: false })
      .limit(8);

    if (kills && kills.length > 0) {
      return kills
        .map((k) => {
          const d = (k.details as Record<string, unknown>) ?? {};
          const bossName = String(d.boss_name ?? d.boss_id ?? 'Desconocido');
          const playerName = String(d.player_name ?? 'Escuadrón');
          return `• Jefe derrotado: ${bossName} por ${playerName} (${new Date(k.created_at).toLocaleDateString()})`;
        })
        .join('\n');
    }
  } catch {
    // Continuar con resumen estándar
  }
  return defaultSummary;
}

async function notifyDiscordPoll(pollData: ResolvedBossPoll): Promise<void> {
  if (!DISCORD_ANNOUNCEMENTS_WEBHOOK_URL || process.env.NODE_ENV === 'test') {
    return;
  }
  try {
    const optionsList = pollData.options.map((o, idx) => `${idx + 1}. ${o.label}`).join('\n');
    await fetch(DISCORD_ANNOUNCEMENTS_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        embeds: [
          {
            title: pollData.title,
            description: `${pollData.question}\n\n**Opciones:**\n${optionsList}\n\n👉 ¡Vota ahora en https://crystaltidessmp.net o dentro del Launcher!`,
            color: 0xff4757,
            footer: {
              text: `Crystal Intelligence Loop • Cierra en ${pollData.closes_in_days} días`,
            },
            timestamp: new Date().toISOString(),
          },
        ],
      }),
    });
  } catch (webhookErr) {
    console.warn('⚠️ No se pudo enviar encuesta de IA al webhook de Discord:', webhookErr);
  }
}

/**
 * Genera una Encuesta de Jefes con IA validada por Zod y multiplicadores asignados por el servidor.
 */
export async function generateAIBossPoll(): Promise<{
  success: boolean;
  poll?: Record<string, unknown>;
  provider_used?: string;
}> {
  try {
    const ragItems = await fetchRagBossKnowledge();
    const ragBossContext = formatRagBossContext(ragItems);
    const verifiedBossIds = extractVerifiedBossIds(ragItems);
    const recentKillsSummary = await fetchRecentKillsSummary();

    const systemPrompt = buildBossPollPrompt(ragBossContext, recentKillsSummary);
    const userPrompt =
      'Analiza el estado del servidor y genera una encuesta semanal atractiva con 3 o 4 jefes distintos para el evento de Flash Bounty.';

    const llmResult = await generateResilientLLMResponse({
      systemPrompt,
      userPrompt,
      temperature: 0.6,
    });

    const pollData = validateAndBuildBossPoll(llmResult.text, verifiedBossIds);
    const closesAt = new Date(
      Date.now() + pollData.closes_in_days * 24 * 60 * 60 * 1000,
    ).toISOString();

    const createdPoll = await createPoll({
      title: pollData.title,
      question: pollData.question,
      options: pollData.options.map((o) => o.label),
      closes_at: closesAt,
    });

    await notifyDiscordPoll(pollData);

    return {
      success: true,
      poll: createdPoll,
      provider_used: llmResult.provider,
    };
  } catch (error) {
    console.error('Error generando encuesta de jefes por IA:', error);
    return {
      success: false,
    };
  }
}
