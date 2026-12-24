import { BookOpen, Flame, Heart, Skull, type LucideIcon } from 'lucide-react';
import type { TFunction } from 'i18next';

export const WIKI_CATEGORY_ICONS: Record<string, LucideIcon> = {
  bosses: Flame,
  mobs_hostiles: Skull,
  mobs_pacificos: Heart,
};

export const getWikiCategoryIcon = (category: string): LucideIcon =>
  WIKI_CATEGORY_ICONS[category] ?? BookOpen;

export const getWikiCategoryLabel = (t: TFunction, category: string): string =>
  t(`wiki.category.${category}`, category.replaceAll('_', ' '));
