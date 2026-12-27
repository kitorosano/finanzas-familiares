import type { AUDIT_ACTIONS } from './audit.constants.js';

export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export type AuditValues = Readonly<Record<string, unknown>>;

export interface AuditLogInput {
  action: AuditAction;
  entityName: string;
  entityId: string;
  oldValues?: AuditValues | null;
  newValues?: AuditValues | null;
}

export interface AuditQuerystring {
  limit?: number;
  offset?: number;
  cursor?: string;
  action?: AuditAction;
  entityName?: string;
  createdFrom?: string;
  createdTo?: string;
}

export interface AuditLogRow {
  id: string;
  user_id: string | null;
  action: AuditAction;
  entity_name: string;
  entity_id: string;
  old_values: AuditValues | null;
  new_values: AuditValues | null;
  created_at: Date;
}

export interface AuditCursor {
  createdAt: string;
  id: string;
}

export interface AuditLogResult {
  data: AuditLogRow[];
  pagination: {
    limit: number;
    offset: number;
    total: number;
    hasMore: boolean;
    nextCursor: string | null;
  };
}
