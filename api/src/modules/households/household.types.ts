import type { CurrencyCode } from '../../types/money.js';

export interface HouseholdMember {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  role: string;
  isActive: boolean;
  joinedAt: string;
}

export interface HouseholdDetail {
  id: string;
  name: string;
  baseCurrencyCode: CurrencyCode;
  timeZone: string;
  cardDueAlertDays: number;
  budgetAlertWarningPct: number;
  budgetAlertCriticalPct: number;
  whatsappAlertsEnabled: boolean;
  createdAt: string;
  updatedAt: string;
  members: HouseholdMember[];
}

export interface UpdateHouseholdBody {
  name?: string;
  baseCurrencyCode?: CurrencyCode;
  timeZone?: string;
  cardDueAlertDays?: number;
  budgetAlertWarningPct?: number;
  budgetAlertCriticalPct?: number;
  whatsappAlertsEnabled?: boolean;
}

export interface HouseholdDbRow {
  id: string;
  name: string;
  base_currency_code: CurrencyCode;
  time_zone: string;
  card_due_alert_days: number;
  budget_alert_warning_pct: number;
  budget_alert_critical_pct: number;
  whatsapp_alerts_enabled: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface HouseholdMemberDbRow {
  id: string;
  user_id: string;
  display_name: string;
  email: string;
  role: string;
  is_active: boolean;
  joined_at: Date;
}

export interface UpdateHouseholdParams {
  name: string;
  baseCurrencyCode: CurrencyCode;
  timeZone: string;
  cardDueAlertDays: number;
  budgetAlertWarningPct: number;
  budgetAlertCriticalPct: number;
  whatsappAlertsEnabled: boolean;
}
