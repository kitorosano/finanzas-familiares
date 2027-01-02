import type { CurrencyCode } from '../../types/money.js';

export type InvitationRole = 'admin' | 'member';

export type InvitationStatus = 'active' | 'expired' | 'revoked' | 'used';

export interface HouseholdInvitation {
  id: string;
  role: InvitationRole;
  invitedEmail: string | null;
  maxUses: number;
  usesCount: number;
  expiresAt: string;
  revokedAt: string | null;
  createdByName: string | null;
  createdAt: string;
  status: InvitationStatus;
}

export interface CreateInvitationBody {
  role?: InvitationRole;
  invitedEmail?: string | null;
  expiresInDays?: number;
  maxUses?: number;
}

export interface CreateInvitationResult {
  invitation: HouseholdInvitation;
  inviteToken: string;
  invitePath: string;
}

export interface PublicInvitationInfo {
  householdName: string;
  role: InvitationRole;
  invitedEmail: string | null;
  expiresAt: string;
}

export interface AcceptInvitationBody {
  displayName: string;
  email: string;
  password: string;
}

export interface InvitationDbRow {
  id: string;
  household_id: string;
  role: InvitationRole;
  invited_email: string | null;
  max_uses: number;
  uses_count: number;
  expires_at: Date;
  revoked_at: Date | null;
  created_by_name: string | null;
  created_at: Date;
  status: InvitationStatus;
}

export interface PublicInvitationDbRow {
  id: string;
  household_id: string;
  household_name: string;
  base_currency_code: CurrencyCode;
  role: InvitationRole;
  invited_email: string | null;
  max_uses: number;
  uses_count: number;
  expires_at: Date;
  revoked_at: Date | null;
}

export interface InsertInvitationParams {
  householdId: string;
  tokenHash: string;
  role: InvitationRole;
  invitedEmail: string | null;
  maxUses: number;
  expiresAt: Date;
  createdBy: string;
}
