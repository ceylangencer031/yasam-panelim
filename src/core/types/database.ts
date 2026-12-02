export type CurrencyCode = "TRY" | "USD" | "EUR" | "GBP";
export type ThemePreference = "light" | "dark" | "system";
export type IncomeSourceType = "salary" | "extra" | "other";
export type DebtType = "bank_loan" | "personal" | "other";
export type PlanStatus = "active" | "completed";
export type NotificationType =
  | "credit_card_due"
  | "installment_due"
  | "debt_due"
  | "favorite_team_match"
  | "weather_alert"
  | "system";

export interface DashboardCardConfig {
  id: string;
  visible: boolean;
  order: number;
}

export interface NotificationSettings {
  credit_card_due: boolean;
  installment_due: boolean;
  debt_due: boolean;
  favorite_team_match: boolean;
  weather_alert: boolean;
  reminder_days_before: number;
}

export interface ProfileRow {
  id: string;
  full_name: string;
  avatar_url: string | null;
  default_currency: CurrencyCode;
  theme: ThemePreference;
  dashboard_layout: { cards: DashboardCardConfig[] };
  notification_settings: NotificationSettings;
  created_at: string;
  updated_at: string;
}

export interface SavedLocationRow {
  id: string;
  user_id: string;
  name: string;
  district: string | null;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
  is_default: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface FavoriteTeamRow {
  id: string;
  user_id: string;
  provider: string;
  external_team_id: string;
  team_name: string;
  team_logo_url: string | null;
  league_name: string | null;
  created_at: string;
}

export interface ExpenseCategoryRow {
  id: string;
  user_id: string;
  name: string;
  icon: string;
  color: string;
  is_default: boolean;
  created_at: string;
}

export interface IncomeRow {
  id: string;
  user_id: string;
  source_type: IncomeSourceType;
  amount: number;
  currency: CurrencyCode;
  income_date: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface ExpenseRow {
  id: string;
  user_id: string;
  category_id: string | null;
  credit_card_id: string | null;
  amount: number;
  currency: CurrencyCode;
  expense_date: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface CreditCardRow {
  id: string;
  user_id: string;
  bank_name: string;
  card_name: string;
  credit_limit: number;
  total_debt: number;
  paid_amount: number;
  minimum_payment: number;
  statement_day: number;
  due_day: number;
  currency: CurrencyCode;
  created_at: string;
  updated_at: string;
}

export interface InstallmentPlanRow {
  id: string;
  user_id: string;
  credit_card_id: string | null;
  description: string;
  total_amount: number;
  installment_count: number;
  monthly_amount: number;
  start_date: string;
  first_due_date: string;
  end_date: string;
  currency: CurrencyCode;
  status: PlanStatus;
  created_at: string;
  updated_at: string;
}

export interface InstallmentPaymentRow {
  id: string;
  user_id: string;
  plan_id: string;
  installment_number: number;
  due_date: string;
  amount: number;
  is_paid: boolean;
  paid_at: string | null;
}

export interface DebtRow {
  id: string;
  user_id: string;
  debt_type: DebtType;
  name: string;
  total_amount: number;
  remaining_amount: number;
  monthly_payment: number;
  payment_day: number | null;
  next_due_date: string | null;
  end_date: string | null;
  currency: CurrencyCode;
  status: PlanStatus;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string;
  related_entity_type: string | null;
  related_entity_id: string | null;
  is_read: boolean;
  scheduled_for: string;
  created_at: string;
}
