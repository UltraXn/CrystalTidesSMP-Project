import {
  dungeonMasterOutputSchema,
  type QuestDifficulty,
  type QuestType,
} from '@crystaltides/shared';
import { supabase, searchModKnowledge, type ModKnowledgeItem } from './ragService.js';
import { buildDungeonMasterPrompt } from './prompts/dungeonMasterPrompt.js';
import { generateResilientLLMResponse } from './llmFallbackPipeline.js';

export interface DailyQuestItem {
  id?: number;
  quest_date: string;
  quest_type: QuestType;
  title: string;
  description: string;
  objectives: Array<{ target: string; amount: number }>;
  reward_kc: number;
  expires_at: string;
  created_at?: string;
}

const QUEST_REWARD_TABLE: Record<QuestType, Record<QuestDifficulty, number>> = {
  HUNT: { EASY: 100, MEDIUM: 150, HARD: 250 },
  CRAFT: { EASY: 90, MEDIUM: 140, HARD: 220 },
  EXPLORE: { EASY: 110, MEDIUM: 180, HARD: 260 },
  COMMERCE: { EASY: 80, MEDIUM: 130, HARD: 200 },
};

const BASELINE_VERIFIED_TARGETS = new Set<string>([
  'minecraft:wither_skeleton',
  'minecraft:ender_dragon',
  'minecraft:wither',
  'structure:ancient_city',
  'cataclysm:ignis',
  'cataclysm:netherite_monstrosity',
  'cataclysm:the_leviathan',
  'cataclysm:ender_guardian',
  'cataclysm:maledictus',
  'mowziesmobs:frostmaw',
  'mowziesmobs:barako',
]);

/**
 * Calcula la recompensa de KilluCoins de forma estrictamente determinista en el servidor.
 */
export function computeQuestRewardKc(questType: QuestType, difficulty: QuestDifficulty): number {
  return QUEST_REWARD_TABLE[questType][difficulty];
}

/**
 * Extrae IDs verificados de entidades/ítems desde el resultado del RAG y el catálogo base.
 */
export function extractVerifiedQuestTargets(modKnowledge: ModKnowledgeItem[]): Set<string> {
  const allowed = new Set<string>(BASELINE_VERIFIED_TARGETS);
  for (const item of modKnowledge) {
    const metaId = item.metadata?.id;
    if (typeof metaId === 'string' && metaId.trim()) {
      allowed.add(metaId.trim());
    }
    const slugName = item.entity_name
      .trim()
      .toLowerCase()
      .split(/[^a-z0-9]/)
      .filter(Boolean)
      .join('_');
    if (item.mod_id && slugName) {
      allowed.add(`${item.mod_id.trim().toLowerCase()}:${slugName}`);
    }
  }
  return allowed;
}

function buildFallbackQuests(todayStr: string, expiresAt: string): DailyQuestItem[] {
  return [
    {
      quest_date: todayStr,
      quest_type: 'HUNT',
      title: 'Desafío del Vacío Abisal',
      description: 'Derrota esqueletos wither en las fortalezas del Nether.',
      objectives: [{ target: 'minecraft:wither_skeleton', amount: 5 }],
      reward_kc: computeQuestRewardKc('HUNT', 'MEDIUM'),
      expires_at: expiresAt,
    },
    {
      quest_date: todayStr,
      quest_type: 'EXPLORE',
      title: 'Exploración de Mazmorras Míticas',
      description: 'Adéntrate en una ciudad antigua en las profundidades.',
      objectives: [{ target: 'structure:ancient_city', amount: 1 }],
      reward_kc: computeQuestRewardKc('EXPLORE', 'MEDIUM'),
      expires_at: expiresAt,
    },
    {
      quest_date: todayStr,
      quest_type: 'HUNT',
      title: 'Prueba de Fuego Abisal',
      description: 'Enfrenta a Ignis en la Arena Ardiendo del Nether.',
      objectives: [{ target: 'cataclysm:ignis', amount: 1 }],
      reward_kc: computeQuestRewardKc('HUNT', 'HARD'),
      expires_at: expiresAt,
    },
  ];
}

export function validateAndBuildDailyQuests(
  rawLlmText: string,
  verifiedTargets: Set<string>,
  todayStr: string,
  expiresAt: string,
): DailyQuestItem[] {
  try {
    const cleanedJson = rawLlmText
      .replace(/```json\s*/gi, '')
      .replace(/```\s*$/g, '')
      .trim();
    const rawParsed: unknown = JSON.parse(cleanedJson);
    const parsed = dungeonMasterOutputSchema.safeParse(rawParsed);

    if (!parsed.success) {
      console.warn('⚠️ Salida del Dungeon Master rechazada por Zod; usando respaldo determinista.');
      return buildFallbackQuests(todayStr, expiresAt);
    }

    const allTargetsVerified = parsed.data.quests.every((quest) =>
      quest.objectives.every((obj) => verifiedTargets.has(obj.target)),
    );
    if (!allTargetsVerified) {
      console.warn(
        '⚠️ Salida del Dungeon Master contiene targets fuera del RAG verificado; usando respaldo determinista.',
      );
      return buildFallbackQuests(todayStr, expiresAt);
    }

    return parsed.data.quests.map((quest) => ({
      quest_date: todayStr,
      quest_type: quest.quest_type,
      title: quest.title,
      description: quest.description,
      objectives: quest.objectives,
      reward_kc: computeQuestRewardKc(quest.quest_type, quest.difficulty),
      expires_at: expiresAt,
    }));
  } catch (err) {
    console.warn(
      '⚠️ Fallo parseando JSON del Dungeon Master, usando misiones de respaldo:',
      err instanceof Error ? err.message : String(err),
    );
    return buildFallbackQuests(todayStr, expiresAt);
  }
}

/**
 * Genera y guarda exactamente 3 misiones diarias del Dungeon Master con recompensas calculadas por el servidor.
 */
export async function generateDailyQuests(): Promise<DailyQuestItem[]> {
  console.log('🎲 El Dungeon Master está generando las Misiones Diarias...');

  const todayStr = new Date().toISOString().split('T')[0];
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  const modKnowledge = await searchModKnowledge('boss item estructura dungeon recompensa', 5);
  const ragContext =
    modKnowledge.length > 0
      ? modKnowledge
          .map((k) => `[${k.mod_id}] ${k.entity_name} (${k.entity_type}): ${JSON.stringify(k.metadata)}`)
          .join('\n')
      : 'Modpack estándar con Cataclysm, Mowzies Mobs y Deeper Darker.';

  const { data: eventRows } = await supabase
    .from('ai_event_stream')
    .select('event_type, details')
    .order('created_at', { ascending: false })
    .limit(5);

  const worldEventsSummary =
    eventRows && eventRows.length > 0
      ? eventRows.map((e) => `[${e.event_type}] ${JSON.stringify(e.details)}`).join('\n')
      : 'Mundo en paz relativa.';

  const systemPrompt = buildDungeonMasterPrompt(ragContext, worldEventsSummary);

  const llmResult = await generateResilientLLMResponse({
    systemPrompt,
    userPrompt: `Genera 3 misiones diarias para la fecha ${todayStr}. Responde estrictamente en formato JSON.`,
    temperature: 0.7,
  });

  const verifiedTargets = extractVerifiedQuestTargets(modKnowledge);
  const questRecords = validateAndBuildDailyQuests(
    llmResult.text,
    verifiedTargets,
    todayStr,
    expiresAt,
  );

  await supabase.from('ai_daily_quests').delete().lt('expires_at', new Date().toISOString());

  const { data: savedQuests, error: dbErr } = await supabase
    .from('ai_daily_quests')
    .insert(questRecords)
    .select();

  if (dbErr) {
    console.error('❌ Error guardando misiones diarias en Supabase:', dbErr.message);
  } else {
    console.log(`✨ Se registraron ${savedQuests?.length || questRecords.length} misiones diarias en Supabase.`);
  }

  return (savedQuests as DailyQuestItem[] | null) || questRecords;
}
