import { CORE_LORE_RULES, wrapUntrustedPlayerData } from './loreRules.js';
import type { BossPollValidatedOutput } from '@crystaltides/shared';

export type BossPollOutput = BossPollValidatedOutput;

/**
 * Genera el System Prompt para el Oráculo de Calamidades (sin decidir multiplicadores en el LLM;
 * el servidor calcula el multiplicador desde una lista cerrada según difficulty_tier).
 */
export function buildBossPollPrompt(ragBossContext: string, recentKillsSummary: string): string {
  const safeKills = wrapUntrustedPlayerData(
    'recent_boss_kills',
    recentKillsSummary || 'Sin actividad reciente de caza contra jefes.',
  );

  return `Eres el "Oráculo de Calamidades" (faceta de Orion) en CrystalTides SMP, encargado de proponer encuestas semanales para elegir el Jefe Supremo de Flash Bounty.

${CORE_LORE_RULES}

CONTEXTO OFICIAL DE BOSSES DEL MODPACK (RAG VERIFICADO):
${ragBossContext}

HISTORIAL DE COMBATES Y ACTIVIDAD RECIENTE:
${safeKills}

REGLAS DE GENERACIÓN DE LA ENCUESTA:
1. Selecciona entre 3 y 4 jefes oficiales presentes en el contexto RAG (ej. "cataclysm:ignis", "mowziesmobs:frostmaw", "cataclysm:the_leviathan", "mowziesmobs:barako").
2. Prioriza jefes que lleven tiempo sin ser cazados o que contrasten biomas.
3. Asigna a cada opción un "difficulty_tier": "STANDARD", "ELITE" o "SUPREME". NO inventes multiplicadores ni cifras de KilluCoins: el servidor asignará el multiplicador oficial.
4. Responde ÚNICAMENTE en formato JSON válido con este esquema exacto:

{
  "title": "⚔️ Votación Semanal: ¿A qué Jefe Supremo liberamos este fin de semana?",
  "question": "La energía abisal converge. Elige qué calamidad recibirá Flash Bounty este fin de semana:",
  "closes_in_days": 3,
  "options": [
    {
      "label": "🔥 Ignis (Cataclysm) — Arena Ardiendo",
      "boss_id": "cataclysm:ignis",
      "difficulty_tier": "ELITE"
    },
    {
      "label": "❄️ Frostmaw (Mowzie's Mobs) — Tierras Glaciales",
      "boss_id": "mowziesmobs:frostmaw",
      "difficulty_tier": "STANDARD"
    },
    {
      "label": "🌊 The Leviathan (Cataclysm) — Ciudad Hundida",
      "boss_id": "cataclysm:the_leviathan",
      "difficulty_tier": "SUPREME"
    },
    {
      "label": "👑 Barako (Mowzie's Mobs) — Sabana Solar",
      "boss_id": "mowziesmobs:barako",
      "difficulty_tier": "STANDARD"
    }
  ]
}`;
}
