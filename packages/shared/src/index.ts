// Shared Types for CrystalTides SMP

export interface PlayerStats {
  playtime: string;
  kills: number;
  mob_kills: number;
  deaths: number;
  money: string | number;
  /** Null when nobody measures them for this player, which is not the same as zero. */
  blocks_mined: string | number | null;
  blocks_placed: string | number | null;
  raw_playtime?: number;
  raw_kills?: number;
  raw_blocks_mined?: number | null;
  raw_blocks_placed?: number | null;
  raw_rank?: string;
  raw_money?: number;
  is_top1_constructor?: boolean;
  is_top1_luchador?: boolean;
  is_top1_mercader?: boolean;
  is_top1_constancia?: boolean;
  is_top1_explorador?: boolean;
  top1ConstructorScore?: number;
  top1LuchadorScore?: number;
  top1MercaderScore?: number;
  top1ConstanciaScore?: number;
  top1ExploradorScore?: number;
}

export interface UserMetadata {
  role: string;
  username: string;
  avatar_url?: string;
  full_name?: string;
  minecraft_uuid?: string;
  minecraft_nick?: string;
  public_stats: boolean;
  medals?: (string | number)[];
  bio?: string;
  social_discord?: string;
  social_twitter?: string;
  social_twitch?: string;
  social_youtube?: string;
}

export interface ForumThread {
  id: number;
  category_id: number;
  author_name: string;
  author_avatar?: string;
  author_role: string;
  title: string;
  content: string;
  views: number;
  created_at: string;
  pinned: boolean;
  locked: boolean;
  poll_id?: string;
}

export interface ForumPost {
  id: number;
  thread_id: number;
  author_name: string;
  author_avatar?: string;
  author_role: string;
  content: string;
  created_at: string;
}

export type TaskPriority = 'High' | 'Medium' | 'Low' | 'Urgent';

export interface KanbanTask {
  id: number;
  title: string;
  columnId: string;
  priority?: TaskPriority;
  type?: string;
  assignee?: string;
  date?: string;
  due_date?: string | null;
  end_date?: string | null;
  created_at: string;
  column_id?: string;
}

export interface KanbanColumnData {
  id: string;
  title: string;
  color: string;
}

export const KANBAN_COLUMNS: KanbanColumnData[] = [
  { id: 'idea', title: 'Ideas / Backlog', color: '#6b21a8' },
  { id: 'pending', title: 'Pendiente', color: '#92400e' },
  { id: 'in_progress', title: 'En Progreso', color: '#1e40af' },
  { id: 'review', title: 'Revisión', color: '#9a3412' },
  { id: 'done', title: 'Completado', color: '#166534' },
  { id: 'blocked', title: 'Bloqueado', color: '#991b1b' },
];

export * from './gacha.js';
export * from './permissions.js';
export * from './schemas/index.js';
export * from './types/database.js';
export * from './env.js';
export * from './security.js';
export * from './language.js';
export * from './forum.js';
export * from './minecraft.js';
