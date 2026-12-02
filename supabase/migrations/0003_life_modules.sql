-- ============================================================================
-- YaşamPanelim — Göç 0003: Yapılacaklar/Hatırlatıcı, Nöbet Takibi ve PC Paneli
-- 100% İdempotent (birden fazla kez güvenle çalıştırılabilir)
-- ============================================================================

-- 1. Yapılacaklar / Alışveriş / Hatırlatıcı Listesi
create table if not exists public.todo_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  list_type text not null default 'todo' check (list_type in ('todo', 'shopping', 'reminder')),
  title text not null,
  note text not null default '',
  due_date date,
  due_time text,
  is_done boolean not null default false,
  done_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_todo_items_user_done
  on public.todo_items(user_id, is_done, due_date);

alter table public.todo_items enable row level security;

drop policy if exists "todo_items_all_own" on public.todo_items;
create policy "todo_items_all_own"
  on public.todo_items for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop trigger if exists trg_todo_items_updated_at on public.todo_items;
create trigger trg_todo_items_updated_at
  before update on public.todo_items
  for each row execute function public.set_updated_at();

-- 2. Özel Güvenlik Nöbet Kod Kuralları (örn. G = 12 saat, N = 12 saat, OFF = 0 saat)
create table if not exists public.shift_code_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null,
  label text not null,
  hours numeric(5, 2) not null default 12,
  color text not null default '#2563eb',
  is_off boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, code)
);

alter table public.shift_code_rules enable row level security;

drop policy if exists "shift_code_rules_all_own" on public.shift_code_rules;
create policy "shift_code_rules_all_own"
  on public.shift_code_rules for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Aylık Nöbet Listeleri (Excel / CSV yükleme meta verisi)
create table if not exists public.shift_schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  year_month text not null, -- YYYY-MM
  title text not null,
  my_staff_name text not null default 'Ceylan Gencer',
  monthly_target_hours numeric(6, 2) not null default 180,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, year_month)
);

alter table public.shift_schedules enable row level security;

drop policy if exists "shift_schedules_all_own" on public.shift_schedules;
create policy "shift_schedules_all_own"
  on public.shift_schedules for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop trigger if exists trg_shift_schedules_updated_at on public.shift_schedules;
create trigger trg_shift_schedules_updated_at
  before update on public.shift_schedules
  for each row execute function public.set_updated_at();

-- 4. Günlük Nöbet Kayıtları (her personel ve her gün için)
create table if not exists public.shift_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  schedule_id uuid not null references public.shift_schedules(id) on delete cascade,
  staff_name text not null,
  shift_date date not null,
  shift_code text not null,
  hours numeric(5, 2) not null default 0,
  note text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  unique (schedule_id, staff_name, shift_date)
);

create index if not exists idx_shift_entries_schedule
  on public.shift_entries(user_id, schedule_id, staff_name);

alter table public.shift_entries enable row level security;

drop policy if exists "shift_entries_all_own" on public.shift_entries;
create policy "shift_entries_all_own"
  on public.shift_entries for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5. Bilgisayarım (PC Parçaları, Güncel Değer ve Güncelleme Takibi)
create table if not exists public.pc_components (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null, -- İşlemci, Ekran Kartı, Anakart, RAM, SSD, Güç Kaynağı, Kasa, Monitör, Diğer
  brand text not null default '',
  model text not null,
  purchase_price numeric(12, 2) not null default 0,
  current_value numeric(12, 2) not null default 0,
  installed_version text not null default '',
  update_source text not null default '', -- nvidia, amd, intel, windows, manual
  support_url text not null default '',
  notes text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_pc_components_user
  on public.pc_components(user_id, sort_order);

alter table public.pc_components enable row level security;

drop policy if exists "pc_components_all_own" on public.pc_components;
create policy "pc_components_all_own"
  on public.pc_components for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop trigger if exists trg_pc_components_updated_at on public.pc_components;
create trigger trg_pc_components_updated_at
  before update on public.pc_components
  for each row execute function public.set_updated_at();
