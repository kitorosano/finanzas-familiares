import type { CurrencyCode } from '../../types/money.js';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
}

export interface AuthHousehold {
  id: string;
  name: string;
  baseCurrencyCode: CurrencyCode;
  role: string;
}

export interface AccessTokenPayload {
  sub: string;
  sid: string;
  hid: string;
  tokenType: 'access';
}

export interface AuthContext {
  sessionId: string;
  user: AuthUser;
  household: AuthHousehold;
}

export interface LoginBody {
  email: string;
  password: string;
  householdId?: string;
}

export interface RegisterBody {
  displayName: string;
  email: string;
  password: string;
  householdName: string;
  baseCurrencyCode?: CurrencyCode;
  timeZone?: string;
}

export interface AuthConfigResponse {
  publicRegistrationEnabled: boolean;
}

export interface ChangePasswordBody {
  currentPassword: string;
  newPassword: string;
}

export interface UpdateProfileBody {
  displayName: string;
}

export interface UserProfileRow {
  id: string;
  email: string;
  display_name: string;
  is_active: boolean;
}

export interface UserPasswordRow {
  id: string;
  password_hash: string | null;
  is_active: boolean;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: AuthUser;
  household: AuthHousehold;
}

export interface UserRow {
  id: string;
  email: string;
  display_name: string;
  password_hash: string | null;
  is_active: boolean;
}

export interface HouseholdRow {
  household_id: string;
  household_name: string;
  base_currency_code: CurrencyCode;
  role: string;
}

export interface SessionMetadata {
  ipAddress: string | null;
  userAgent: string | null;
}

export interface RefreshRow {
  refresh_token_id: string;
  session_id: string;
  token_expires_at: Date;
  token_used_at: Date | null;
  token_revoked_at: Date | null;
  user_id: string;
  household_id: string;
  session_expires_at: Date;
  session_revoked_at: Date | null;
  email: string;
  display_name: string;
  is_active: boolean;
  household_name: string;
  base_currency_code: CurrencyCode;
  role: string;
}

export interface SessionResult {
  refreshToken: string;
  accessToken: string;
  authResponse: AuthResponse;
}

export interface AuthenticatedSessionRow {
  session_id: string;
  user_id: string;
  email: string;
  display_name: string;
  household_id: string;
  household_name: string;
  base_currency_code: CurrencyCode;
  role: string;
}

export interface CreatedIdRow {
  id: string;
}
