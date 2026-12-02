-- ============================================================================
-- YaşamPanelim — Hesap Bazlı Finans, Birleşik İşlemler ve Bütçeler
-- Migration: 0002_accounts_and_transactions.sql (Tekrar çalıştırmaya uyumlu)
-- ============================================================================

-- Profil tablosuna fatura/bütçe döngü başlangıç günü ekle (varsayılan: ayın 15'i)
alter table public.profiles
  add column if not exists billing_cycle_start_day integer not null default 15
  check (billing_cycle_start_day between 1 and 28);

-- 1. HESAPLAR (Banka, Nakit, Kredi Kartı, Kişisel Borç/Alacak)
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  account_type text not null check (
    account_type in ('credit_card', 'bank', 'cash', 'personal')
  ),
  icon text not null default 'wallet',
  color text not null default '#06b6d4',
  balance numeric(14,2) not null default 0,
  credit_limit numeric(14,2) not null default 0 check (credit_limit >= 0),
  statement_day integer not null default 15 check (statement_day between 1 and 31),
  due_day integer not null default 25 check (due_day between 1 and 31),
  cycle_statement_total numeric(14,2) not null default 0 check (cycle_statement_total >= 0),
  cycle_paid_amount numeric(14,2) not null default 0 check (cycle_paid_amount >= 0),
  currency text not null default 'TRY',
  is_favorite boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_accounts_user_id on public.accounts(user_id);

drop trigger if exists trg_accounts_updated_at on public.accounts;
create trigger trg_accounts_updated_at
  before update on public.accounts
  for each row execute function public.set_updated_at();

alter table public.accounts enable row level security;

drop policy if exists "accounts_all_own" on public.accounts;
create policy "accounts_all_own"
  on public.accounts for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. BİRLEŞİK İŞLEMLER (Gider, Gelir, Ödeme, Transfer, Hesap Mutabakatı)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete cascade,
  to_account_id uuid references public.accounts(id) on delete set null,
  category_id uuid references public.expense_categories(id) on delete set null,
  type text not null check (
    type in ('expense', 'income', 'payment', 'transfer', 'reconciliation')
  ),
  title text not null default 'Genel',
  note text not null default '',
  amount numeric(14,2) not null check (amount >= 0),
  signed_delta numeric(14,2) not null default 0,
  transaction_date date not null default current_date,
  currency text not null default 'TRY',
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_transactions_user_date
  on public.transactions(user_id, transaction_date desc, created_at desc);

create index if not exists idx_transactions_account_date
  on public.transactions(account_id, transaction_date desc);

alter table public.transactions enable row level security;

drop policy if exists "transactions_all_own" on public.transactions;
create policy "transactions_all_own"
  on public.transactions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. KATEGORİ BÜTÇELERİ
create table if not exists public.category_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null references public.expense_categories(id) on delete cascade,
  monthly_limit numeric(14,2) not null check (monthly_limit > 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, category_id)
);

drop trigger if exists trg_category_budgets_updated_at on public.category_budgets;
create trigger trg_category_budgets_updated_at
  before update on public.category_budgets
  for each row execute function public.set_updated_at();

alter table public.category_budgets enable row level security;

drop policy if exists "category_budgets_all_own" on public.category_budgets;
create policy "category_budgets_all_own"
  on public.category_budgets for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
