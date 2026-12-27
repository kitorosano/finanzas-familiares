import type { TAG_COLORS } from './tag.constants.js';

export type TagColor = (typeof TAG_COLORS)[number];

export interface TagParams {
  tagId: string;
}

export interface TagSummary {
  id: string;
  name: string;
  color: TagColor;
}

export interface TagRow extends TagSummary {
  usageCount: number;
  createdAt: Date;
}

export interface CreateTagBody {
  name: string;
  color?: TagColor;
}

export interface UpdateTagBody {
  name?: string;
  color?: TagColor;
}
