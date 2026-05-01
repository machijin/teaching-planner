-- ════════════════════════════════════════════════════════════════════
-- Teaching Schedule Planner — initial schema
-- Single-tenant, magic-link auth, shared data
-- ════════════════════════════════════════════════════════════════════

-- ─── Allowlist of authorized admin emails ────────────────────────────
-- Magic link signups only succeed for emails in this table.
-- Seed this manually in the Supabase dashboard before inviting users.
create table if not exists authorized_emails (
  email text primary key,
  added_at timestamptz default now(),
  note text
);

-- ─── Teachers ─────────────────────────────────────────────────────────
create table if not exists teachers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  speaks_japanese boolean default false,
  color text default '#2874a6',
  timerex_url text,
  capacity int default 1,
  active boolean default true,
  display_order int default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ─── Teacher availability ─────────────────────────────────────────────
-- Each row = one (teacher, day_of_week, slot_time) the teacher is available.
-- 30-minute granularity to match the UI grid.
create table if not exists teacher_availability (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references teachers(id) on delete cascade,
  day_of_week int not null check (day_of_week between 0 and 6),  -- 0=Sunday
  slot_time time not null,
  created_at timestamptz default now(),
  unique (teacher_id, day_of_week, slot_time)
);

create index if not exists idx_avail_teacher on teacher_availability(teacher_id);
create index if not exists idx_avail_slot on teacher_availability(day_of_week, slot_time);

-- ─── Demand heatmap ───────────────────────────────────────────────────
-- 10-minute granularity, intensity 0-5.
-- Single shared heatmap (no multiple named heatmaps yet — add a `name`
-- column and unique constraint when needed).
create table if not exists demand_slots (
  id uuid primary key default gen_random_uuid(),
  day_of_week int not null check (day_of_week between 0 and 6),
  slot_time time not null,
  intensity int not null check (intensity between 0 and 5),
  updated_at timestamptz default now(),
  unique (day_of_week, slot_time)
);

create index if not exists idx_demand_slot on demand_slots(day_of_week, slot_time);

-- ─── Settings ─────────────────────────────────────────────────────────
-- Single-row table holding the entire model-parameters JSON.
-- A single-row table is simpler than a key-value table for nested config.
create table if not exists settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null,
  updated_at timestamptz default now()
);

-- Insert default settings if missing
insert into settings (id, data) values (1, '{
  "jpPreferenceRate": 0.7,
  "intensityMap": [0, 1, 2, 3, 5, 8],
  "businessHours": { "start": 8, "end": 21 },
  "targets": {
    "coverage": 0.95,
    "singleRedundancy": 0.80,
    "dualRedundancy": 0.60,
    "jpCoverage": 0.90
  },
  "thresholds": {
    "deficitForHiring": 0.10,
    "surplusForReduction": 0.40
  },
  "growth": { "weeklyRate": 0.02 },
  "seasonality": {
    "enabled": true,
    "periods": [
      { "start": 1, "end": 3, "multiplier": 0.7, "label": "New Year lull" },
      { "start": 4, "end": 13, "multiplier": 1.3, "label": "Winter exam prep" },
      { "start": 14, "end": 17, "multiplier": 1.4, "label": "Academic year start" },
      { "start": 18, "end": 26, "multiplier": 1.1, "label": "Spring through early summer" },
      { "start": 27, "end": 35, "multiplier": 0.6, "label": "Summer break" },
      { "start": 36, "end": 43, "multiplier": 1.1, "label": "Autumn term" },
      { "start": 44, "end": 50, "multiplier": 1.3, "label": "Year-end exam prep" },
      { "start": 51, "end": 53, "multiplier": 0.5, "label": "Year-end holidays" }
    ]
  }
}'::jsonb)
on conflict (id) do nothing;

-- ─── Updated_at triggers ─────────────────────────────────────────────
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_teachers_updated on teachers;
create trigger trg_teachers_updated before update on teachers
  for each row execute function set_updated_at();

drop trigger if exists trg_demand_updated on demand_slots;
create trigger trg_demand_updated before update on demand_slots
  for each row execute function set_updated_at();

drop trigger if exists trg_settings_updated on settings;
create trigger trg_settings_updated before update on settings
  for each row execute function set_updated_at();

-- ════════════════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY
-- ════════════════════════════════════════════════════════════════════

alter table teachers enable row level security;
alter table teacher_availability enable row level security;
alter table demand_slots enable row level security;
alter table settings enable row level security;
alter table authorized_emails enable row level security;

-- Helper: is the current user authorized?
create or replace function is_authorized()
returns boolean as $$
  select exists (
    select 1 from authorized_emails
    where email = (select email from auth.users where id = auth.uid())
  );
$$ language sql stable security definer;

-- Authorized users can do anything on shared tables; everyone else gets nothing.
create policy "authorized_all_teachers" on teachers
  for all using (is_authorized()) with check (is_authorized());

create policy "authorized_all_avail" on teacher_availability
  for all using (is_authorized()) with check (is_authorized());

create policy "authorized_all_demand" on demand_slots
  for all using (is_authorized()) with check (is_authorized());

create policy "authorized_all_settings" on settings
  for all using (is_authorized()) with check (is_authorized());

-- The allowlist itself: read-only for authorized users, no inserts via API
-- (manage it in the Supabase dashboard).
create policy "authorized_read_emails" on authorized_emails
  for select using (is_authorized());

-- ════════════════════════════════════════════════════════════════════
-- REALTIME
-- ════════════════════════════════════════════════════════════════════

-- Enable realtime broadcasts so multiple admins see live updates.
alter publication supabase_realtime add table teachers;
alter publication supabase_realtime add table teacher_availability;
alter publication supabase_realtime add table demand_slots;
alter publication supabase_realtime add table settings;
