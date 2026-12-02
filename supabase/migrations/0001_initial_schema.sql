-- ============================================================================
-- YaşamPanelim — Başlangıç Veritabanı Şeması ve Güvenlik Politikaları (RLS)
-- Migration: 0001_initial_schema.sql (Tekrar çalıştırmaya %100 uyumlu)
-- Veritabanı: PostgreSQL (Supabase)
--
-- GÜVENLİK KURALI:
-- Her kişisel tabloda Row Level Security (RLS) etkindir.
-- Kullanıcılar YALNIZCA kendi user_id kayıtlarını okuyabilir/değiştirebilir.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Yardımcı Fonksiyon: updated_at kolonunu otomatik güncelle
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ============================================================================
-- 1. ÇEKİRDEK: KULLANICI PROFİLİ VE TERCİHLER
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  avatar_url text,
  default_currency text not null default 'TRY'
    check (default_currency in ('TRY', 'USD', 'EUR', 'GBP')),
  theme text not null default 'system'
    check (theme in ('light', 'dark', 'system')),
  dashboard_layout jsonb not null default '{
    "cards": [
      {"id": "weather", "visible": true, "order": 1},
      {"id": "finance_summary", "visible": true, "order": 2},
      {"id": "upcoming_payments", "visible": true, "order": 3},
      {"id": "sports_today", "visible": true, "order": 4},
      {"id": "reminders", "visible": true, "order": 5}
    ]
  }'::jsonb,
  notification_settings jsonb not null default '{
    "credit_card_due": true,
    "installment_due": true,
    "debt_due": true,
    "favorite_team_match": true,
    "weather_alert": true,
    "reminder_days_before": 3
  }'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ============================================================================
-- 2. HAVA DURUMU MODÜLÜ
-- ============================================================================
create table if not exists public.saved_locations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  district text,
  city text not null,
  country text not null default 'Türkiye',
  latitude double precision not null,
  longitude double precision not null,
  timezone text not null default 'Europe/Istanbul',
  is_default boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_saved_locations_user_id
  on public.saved_locations(user_id);

drop trigger if exists trg_saved_locations_updated_at on public.saved_locations;
create trigger trg_saved_locations_updated_at
  before update on public.saved_locations
  for each row execute function public.set_updated_at();

alter table public.saved_locations enable row level security;

drop policy if exists "saved_locations_all_own" on public.saved_locations;
create policy "saved_locations_all_own"
  on public.saved_locations for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Ortak gerçekleşmiş geçmiş hava önbelleği (sadece sunucu yazar, giriş yapanlar okur)
create table if not exists public.weather_history_cache (
  id uuid primary key default gen_random_uuid(),
  lat_round numeric(6,2) not null,
  lon_round numeric(6,2) not null,
  observed_date date not null,
  temp_max numeric(5,2),
  temp_min numeric(5,2),
  temp_avg numeric(5,2),
  feels_like_avg numeric(5,2),
  humidity numeric(5,2),
  wind_speed numeric(6,2),
  wind_direction numeric(5,2),
  precipitation_mm numeric(6,2),
  condition_text text,
  condition_code text,
  source text not null default 'visual_crossing',
  raw_payload jsonb,
  fetched_at timestamptz not null default timezone('utc', now()),
  unique (lat_round, lon_round, observed_date, source)
);

alter table public.weather_history_cache enable row level security;

drop policy if exists "weather_history_cache_select_authenticated" on public.weather_history_cache;
create policy "weather_history_cache_select_authenticated"
  on public.weather_history_cache for select
  to authenticated
  using (true);

-- Ortak tahmin önbelleği (30 dk TTL, sadece sunucu yazar)
create table if not exists public.weather_forecast_cache (
  cache_key text primary key,
  source text not null default 'open_meteo',
  payload jsonb not null,
  expires_at timestamptz not null,
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.weather_forecast_cache enable row level security;

drop policy if exists "weather_forecast_cache_select_authenticated" on public.weather_forecast_cache;
create policy "weather_forecast_cache_select_authenticated"
  on public.weather_forecast_cache for select
  to authenticated
  using (true);

-- ============================================================================
-- 3. SPOR VE MAÇ TAKİP MODÜLÜ
-- ============================================================================
create table if not exists public.favorite_teams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null default 'goal-api',
  external_team_id text not null,
  team_name text not null,
  team_logo_url text,
  league_name text,
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, provider, external_team_id)
);

create index if not exists idx_favorite_teams_user_id
  on public.favorite_teams(user_id);

alter table public.favorite_teams enable row level security;

drop policy if exists "favorite_teams_all_own" on public.favorite_teams;
create policy "favorite_teams_all_own"
  on public.favorite_teams for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Ortak spor/maç önbelleği (kota koruması için sunucu yazar)
create table if not exists public.sports_cache (
  cache_key text primary key,
  provider text not null,
  payload jsonb not null,
  expires_at timestamptz not null,
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.sports_cache enable row level security;

drop policy if exists "sports_cache_select_authenticated" on public.sports_cache;
create policy "sports_cache_select_authenticated"
  on public.sports_cache for select
  to authenticated
  using (true);

-- ============================================================================
-- 4. KİŞİSEL FİNANS MODÜLÜ
-- ============================================================================

-- 4.1 Gider Kategorileri (kullanıcıya özel + kayıt anında eklenen varsayılanlar)
create table if not exists public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  icon text not null default 'tag',
  color text not null default '#0d9488',
  is_default boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, name)
);

create index if not exists idx_expense_categories_user_id
  on public.expense_categories(user_id);

alter table public.expense_categories enable row level security;

drop policy if exists "expense_categories_all_own" on public.expense_categories;
create policy "expense_categories_all_own"
  on public.expense_categories for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4.2 Gelirler
create table if not exists public.incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_type text not null check (source_type in ('salary', 'extra', 'other')),
  amount numeric(14,2) not null check (amount > 0),
  currency text not null default 'TRY',
  income_date date not null,
  description text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_incomes_user_date
  on public.incomes(user_id, income_date desc);

drop trigger if exists trg_incomes_updated_at on public.incomes;
create trigger trg_incomes_updated_at
  before update on public.incomes
  for each row execute function public.set_updated_at();

alter table public.incomes enable row level security;

drop policy if exists "incomes_all_own" on public.incomes;
create policy "incomes_all_own"
  on public.incomes for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4.3 Kredi Kartları
create table if not exists public.credit_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bank_name text not null,
  card_name text not null,
  credit_limit numeric(14,2) not null check (credit_limit >= 0),
  total_debt numeric(14,2) not null default 0 check (total_debt >= 0),
  paid_amount numeric(14,2) not null default 0 check (paid_amount >= 0),
  minimum_payment numeric(14,2) not null default 0 check (minimum_payment >= 0),
  statement_day integer not null check (statement_day between 1 and 31),
  due_day integer not null check (due_day between 1 and 31),
  currency text not null default 'TRY',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_credit_cards_user_id
  on public.credit_cards(user_id);

drop trigger if exists trg_credit_cards_updated_at on public.credit_cards;
create trigger trg_credit_cards_updated_at
  before update on public.credit_cards
  for each row execute function public.set_updated_at();

alter table public.credit_cards enable row level security;

drop policy if exists "credit_cards_all_own" on public.credit_cards;
create policy "credit_cards_all_own"
  on public.credit_cards for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4.4 Kredi Kartı Ödeme Geçmişi
create table if not exists public.credit_card_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  credit_card_id uuid not null references public.credit_cards(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  payment_date date not null default current_date,
  note text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_credit_card_payments_card
  on public.credit_card_payments(credit_card_id, payment_date desc);

alter table public.credit_card_payments enable row level security;

drop policy if exists "credit_card_payments_all_own" on public.credit_card_payments;
create policy "credit_card_payments_all_own"
  on public.credit_card_payments for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4.5 Giderler
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.expense_categories(id) on delete set null,
  credit_card_id uuid references public.credit_cards(id) on delete set null,
  amount numeric(14,2) not null check (amount > 0),
  currency text not null default 'TRY',
  expense_date date not null,
  description text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_expenses_user_date
  on public.expenses(user_id, expense_date desc);

drop trigger if exists trg_expenses_updated_at on public.expenses;
create trigger trg_expenses_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

alter table public.expenses enable row level security;

drop policy if exists "expenses_all_own" on public.expenses;
create policy "expenses_all_own"
  on public.expenses for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4.6 Taksit Planları
create table if not exists public.installment_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  credit_card_id uuid references public.credit_cards(id) on delete set null,
  description text not null,
  total_amount numeric(14,2) not null check (total_amount > 0),
  installment_count integer not null check (installment_count between 1 and 120),
  monthly_amount numeric(14,2) not null check (monthly_amount > 0),
  start_date date not null,
  first_due_date date not null,
  end_date date not null,
  currency text not null default 'TRY',
  status text not null default 'active' check (status in ('active', 'completed')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_installment_plans_user_id
  on public.installment_plans(user_id);

drop trigger if exists trg_installment_plans_updated_at on public.installment_plans;
create trigger trg_installment_plans_updated_at
  before update on public.installment_plans
  for each row execute function public.set_updated_at();

alter table public.installment_plans enable row level security;

drop policy if exists "installment_plans_all_own" on public.installment_plans;
create policy "installment_plans_all_own"
  on public.installment_plans for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4.7 Taksit Ödeme Satırları (Otomatik oluşturulan aylık taksit takvimi)
create table if not exists public.installment_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references public.installment_plans(id) on delete cascade,
  installment_number integer not null check (installment_number >= 1),
  due_date date not null,
  amount numeric(14,2) not null check (amount > 0),
  is_paid boolean not null default false,
  paid_at timestamptz,
  unique (plan_id, installment_number)
);

create index if not exists idx_installment_payments_user_due
  on public.installment_payments(user_id, due_date);

alter table public.installment_payments enable row level security;

drop policy if exists "installment_payments_all_own" on public.installment_payments;
create policy "installment_payments_all_own"
  on public.installment_payments for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4.8 Borç Takibi (Banka Kredileri & Kişisel Borçlar)
create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  debt_type text not null check (debt_type in ('bank_loan', 'personal', 'other')),
  name text not null,
  total_amount numeric(14,2) not null check (total_amount > 0),
  remaining_amount numeric(14,2) not null check (remaining_amount >= 0),
  monthly_payment numeric(14,2) not null default 0 check (monthly_payment >= 0),
  payment_day integer check (payment_day between 1 and 31),
  next_due_date date,
  end_date date,
  currency text not null default 'TRY',
  status text not null default 'active' check (status in ('active', 'completed')),
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_debts_user_id
  on public.debts(user_id);

drop trigger if exists trg_debts_updated_at on public.debts;
create trigger trg_debts_updated_at
  before update on public.debts
  for each row execute function public.set_updated_at();

alter table public.debts enable row level security;

drop policy if exists "debts_all_own" on public.debts;
create policy "debts_all_own"
  on public.debts for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4.9 Borç Ödeme Geçmişi
create table if not exists public.debt_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  debt_id uuid not null references public.debts(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  payment_date date not null default current_date,
  note text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_debt_payments_debt_id
  on public.debt_payments(debt_id, payment_date desc);

alter table public.debt_payments enable row level security;

drop policy if exists "debt_payments_all_own" on public.debt_payments;
create policy "debt_payments_all_own"
  on public.debt_payments for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================================================
-- 5. BİLDİRİM, HATIRLATMA VE HATA KAYIT SİSTEMİ
-- ============================================================================
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (
    type in ('credit_card_due', 'installment_due', 'debt_due', 'favorite_team_match', 'weather_alert', 'system')
  ),
  title text not null,
  body text not null,
  related_entity_type text,
  related_entity_id uuid,
  is_read boolean not null default false,
  scheduled_for timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_notifications_user_read
  on public.notifications(user_id, is_read, scheduled_for desc);

alter table public.notifications enable row level security;

drop policy if exists "notifications_all_own" on public.notifications;
create policy "notifications_all_own"
  on public.notifications for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  device_label text,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.push_subscriptions enable row level security;

drop policy if exists "push_subscriptions_all_own" on public.push_subscriptions;
create policy "push_subscriptions_all_own"
  on public.push_subscriptions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.app_error_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  level text not null default 'error' check (level in ('info', 'warn', 'error')),
  module text not null,
  message text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_app_error_logs_created
  on public.app_error_logs(created_at desc);

alter table public.app_error_logs enable row level security;

drop policy if exists "app_error_logs_select_own" on public.app_error_logs;
create policy "app_error_logs_select_own"
  on public.app_error_logs for select
  using (auth.uid() = user_id);

drop policy if exists "app_error_logs_insert_own" on public.app_error_logs;
create policy "app_error_logs_insert_own"
  on public.app_error_logs for insert
  with check (auth.uid() = user_id or user_id is null);

-- ============================================================================
-- 6. YENİ KULLANICI KAYDINDA OTOMATİK PROFİL & VARSAYILAN KATEGORİLER
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', '')
  )
  on conflict (id) do nothing;

  insert into public.expense_categories (user_id, name, icon, color, is_default)
  values
    (new.id, 'Market', 'shopping-cart', '#10b981', true),
    (new.id, 'Akaryakıt', 'fuel', '#f59e0b', true),
    (new.id, 'Faturalar', 'receipt', '#3b82f6', true),
    (new.id, 'Alışveriş', 'shopping-bag', '#ec4899', true),
    (new.id, 'Ulaşım', 'bus', '#06b6d4', true),
    (new.id, 'Yemek', 'utensils', '#f97316', true),
    (new.id, 'Kira', 'home', '#6366f1', true),
    (new.id, 'Diğer', 'tag', '#64748b', true)
  on conflict (user_id, name) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 7. PROFİL FOTOĞRAFLARI İÇİN DEPOLAMA ALANI (STORAGE) VE GÜVENLİK
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read"
  on storage.objects for select
  using (bucket_id = 'avatars');

drop policy if exists "avatars_insert_own_folder" on storage.objects;
create policy "avatars_insert_own_folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_update_own_folder" on storage.objects;
create policy "avatars_update_own_folder"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_delete_own_folder" on storage.objects;
create policy "avatars_delete_own_folder"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
