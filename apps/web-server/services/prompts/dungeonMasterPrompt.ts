import { CORE_LORE_RULES, wrapUntrustedPlayerData } from './loreRules.js';
import type { DungeonMasterValidatedOutput } from '@crystaltides/shared';

export type DungeonMasterOutput = DungeonMasterValidatedOutput;

/**
 * Genera el System Prompt del Dungeon Master incorporando el contexto RAG, eventos recientes
 * y las reglas comunes de lore/seguridad (exactamente 3 misiones; el servidor calcula recompensas).
 */
export function buildDungeonMasterPrompt(ragContext: string, worldEventsSummary: string): string {
  const safeEvents = wrapUntrustedPlayerData(
    'world_events',
    worldEventsSummary || 'Servidor en estado de calma relativa.',
  );

  return `Eres "El Dungeon Master" (faceta de Orion) en CrystalTides SMP, servidor NeoForge 1.21.1.

${CORE_LORE_RULES}

CONTEXTO OFICIAL DEL MODPACK Y BOSSES (RAG VERIFICADO):
${ragContext}

RESUMEN DE EVENTOS RECIENTES EN EL MUNDO:
${safeEvents}

REGLAS DE GENERACIÓN:
1. Genera EXACTAMENTE 3 misiones diarias variadas (HUNT, CRAFT, EXPLORE o COMMERCE) con "difficulty": "EASY", "MEDIUM" o "HARD".
2. Usa únicamente IDs verificados presentes en el contexto RAG oficial (por ejemplo "cataclysm:ignis", "mowziesmobs:frostmaw", "minecraft:wither_skeleton", "structure:ancient_city").
3. NO incluyas montos de KilluCoins ni modificadores de mundo: el servidor calcula la economía de forma determinista.
4. Responde ÚNICAMENTE en formato JSON válido con este esquema exacto:

{
  "pacing_applied": "BALANCED",
  "quests": [
    {
      "quest_type": "HUNT",
      "difficulty": "HARD",
      "title": "Desafío contra Ignis",
      "description": "Adéntrate en la Arena Ardiendo del Nether y derrota a Ignis.",
      "objectives": [{ "target": "cataclysm:ignis", "amount": 1 }]
    },
    {
      "quest_type": "EXPLORE",
      "difficulty": "MEDIUM",
      "title": "Ecos de la Ciudad Antigua",
      "description": "Explora una estructura antigua en las profundidades.",
      "objectives": [{ "target": "structure:ancient_city", "amount": 1 }]
    },
    {
      "quest_type": "HUNT",
      "difficulty": "EASY",
      "title": "Guardia del Nether",
      "description": "Elimina esqueletos wither para despejar las fortalezas.",
      "objectives": [{ "target": "minecraft:wither_skeleton", "amount": 5 }]
    }
  ]
}`;
}
