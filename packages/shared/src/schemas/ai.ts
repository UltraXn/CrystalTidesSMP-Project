import { z } from 'zod';

export const QUEST_TYPES = ['HUNT', 'CRAFT', 'EXPLORE', 'COMMERCE'] as const;
export const QUEST_DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'] as const;
export const QUEST_PACING_MODES = ['FAST', 'BALANCED', 'SLOW'] as const;
export const BOSS_DIFFICULTY_TIERS = ['STANDARD', 'ELITE', 'SUPREME'] as const;
export const BOSS_MULTIPLIER_ALLOWLIST = ['2.0x KC', '2.5x KC', '3.0x KC'] as const;

export const dungeonMasterObjectiveSchema = z.object({
  target: z.string().trim().min(1).max(100),
  amount: z.number().int().min(1).max(64),
});

export const dungeonMasterQuestInputSchema = z.object({
  quest_type: z.enum(QUEST_TYPES),
  difficulty: z.enum(QUEST_DIFFICULTIES).default('MEDIUM'),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(8).max(400),
  objectives: z.array(dungeonMasterObjectiveSchema).min(1).max(3),
});

export const dungeonMasterOutputSchema = z.object({
  pacing_applied: z.enum(QUEST_PACING_MODES).default('BALANCED'),
  quests: z.array(dungeonMasterQuestInputSchema).length(3),
});

export const bossPollOptionInputSchema = z.object({
  label: z.string().trim().min(3).max(140),
  boss_id: z
    .string()
    .trim()
    .regex(/^[a-z0-9_]+:[a-z0-9_]+$/, 'boss_id must be a valid namespaced ID'),
  difficulty_tier: z.enum(BOSS_DIFFICULTY_TIERS).default('ELITE'),
});

export const bossPollOutputSchema = z.object({
  title: z.string().trim().min(5).max(160),
  question: z.string().trim().min(10).max(500),
  closes_in_days: z.number().int().min(1).max(7).default(3),
  options: z.array(bossPollOptionInputSchema).min(3).max(4),
});

const REQUIRED_NEWSPAPER_SECTIONS = [
  '## 🚨 1.',
  '## ⚔️ 2.',
  '## 🗣️ 3.',
  '## 🤡 4.',
  '## 👑 5.',
] as const;

export const newspaperMarkdownSchema = z
  .string()
  .trim()
  .min(120, 'Newspaper edition too short')
  .max(12_000, 'Newspaper edition too long')
  .refine(
    (md) => REQUIRED_NEWSPAPER_SECTIONS.every((heading) => md.includes(heading)),
    'Newspaper edition must include all 5 canonical H2 sections',
  );

export const internalAIPipelineBodySchema = z.object({
  job: z.enum(['daily', 'boss_poll', 'all']).default('daily'),
  run_key: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9:_-]{3,80}$/, 'Invalid run_key format')
    .optional(),
});

export const internalAIPipelineSchema = z.object({
  body: internalAIPipelineBodySchema.optional().default({ job: 'daily' }),
});

export type QuestType = (typeof QUEST_TYPES)[number];
export type QuestDifficulty = (typeof QUEST_DIFFICULTIES)[number];
export type BossDifficultyTier = (typeof BOSS_DIFFICULTY_TIERS)[number];
export type BossMultiplier = (typeof BOSS_MULTIPLIER_ALLOWLIST)[number];
export type DungeonMasterValidatedOutput = z.infer<typeof dungeonMasterOutputSchema>;
export type BossPollValidatedOutput = z.infer<typeof bossPollOutputSchema>;
export type InternalAIPipelineBody = z.infer<typeof internalAIPipelineBodySchema>;
