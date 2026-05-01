# Teaching Schedule Planner

Operational dashboard for managing teacher availability, student demand, and capacity risk for a small English teaching team. Built on Vite + React + Supabase.

## Features

- **Dashboard** — system status, KPIs, critical times, hiring recommendations, 26-week projection with seasonality
- **Demand heatmap** — paint student demand at 10-minute granularity, 6 intensity levels
- **Teacher management** — CRUD for teachers with name, Japanese flag, color, capacity, TimeRex URL
- **Availability painter** — per-teacher 30-minute weekly grid; click and drag
- **Gap analysis** — coverage density heatmap
- **Risk analysis** — RAID-style redundancy model; teacher criticality; worst-case loss simulation
- **Settings** — fully configurable model parameters with seasonality editor

All data is shared across team admins via Supabase, with realtime sync between sessions.

## Setup

### 1. Create a Supabase project

Go to https://supabase.com and create a new project. Note the project URL and `anon` public key (Settings → API).

### 2. Run the schema migration

In your Supabase project, open SQL Editor and run the contents of `supabase/migrations/0001_initial.sql`. This creates tables, RLS policies, realtime publication, and seeds default settings.

### 3. Allowlist admin emails

In SQL Editor:

```sql
insert into authorized_emails (email, note) values
  ('alice@example.com', 'Manager'),
  ('bob@example.com',   'Schedule lead');
```

Only emails in this table can sign in via magic link. Anyone else who tries gets a polite "not authorized" screen.

### 4. Configure email auth

In Supabase: Authentication → Providers → Email. Enable email auth. The default magic-link flow will work; you may want to customize the email template.

For local development, the magic link will redirect to `http://localhost:5173`. For production, add your deployed URL to Authentication → URL Configuration → Redirect URLs.

### 5. Local development

```bash
cp .env.example .env
# Edit .env with your VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```

Visit `http://localhost:5173`. Enter an allowlisted email to receive a magic link.

### 6. Deploy

```bash
npm run build
```

Deploy the `dist/` folder to Vercel, Netlify, Cloudflare Pages, or any static host. Set the same `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as environment variables in your host's dashboard.

## Architecture notes

**Data flow.** Supabase is the source of truth. The UI loads on mount, then subscribes to postgres_changes for realtime updates. Edits go directly to Supabase; the realtime subscription brings the change back, ensuring all admins see the same state.

**Optimistic updates.** Demand and availability painting update local state immediately and write to Supabase asynchronously. If a write fails, an error toast appears and the UI rolls back via realtime sync.

**Batch writes.** The availability painter accumulates changes during a drag and flushes one diff-based sync at mouseup, rather than firing a write per cell. The demand painter does per-cell writes since its drag is typically just adjusting a few cells.

**Settings as JSONB.** The settings table is a single-row JSONB blob rather than a key-value table. This keeps nested config (seasonality periods, targets) simple to read and write atomically.

**Soft delete vs hard delete.** Teacher deletes are hard (cascades to availability) for now. If you start tracking historical bookings, switch to soft delete via `active = false`.

## Schema overview

```
teachers              (id, name, speaks_japanese, color, timerex_url, capacity, active)
teacher_availability  (id, teacher_id, day_of_week, slot_time)
demand_slots          (id, day_of_week, slot_time, intensity)
settings              (id=1, data jsonb)
authorized_emails     (email, added_at, note)
```

RLS: every authenticated user whose email is in `authorized_emails` can read and write all four data tables. Manage the allowlist in the Supabase dashboard.

## Bringing in the existing spreadsheet data

If you already have teachers and their schedules in Google Sheets, you can seed the database via SQL:

```sql
-- Teachers
insert into teachers (name, speaks_japanese, color, timerex_url) values
  ('Kiyo',   true,  '#c0392b', 'https://timerex.net/s/Listening/be8a679b'),
  ('Jan',    false, '#2874a6', 'https://timerex.net/s/Listening/dd4e816a'),
  ('Chase',  false, '#1e8449', 'https://timerex.net/s/Listening/f891d114'),
  ('Isha',   false, '#b7950b', 'https://timerex.net/s/Listening/cfae90fc'),
  ('Robert', false, '#6c3483', 'https://timerex.net/s/Listening/9c35c8b9'),
  ('Ashley', false, '#cb4335', 'https://timerex.net/s/Listening/12451ee3'),
  ('Antara', false, '#148f77', null),
  ('Simon',  false, '#2e86c1', null),
  ('Hubert', false, '#7d3c98', null),
  ('Halen',  false, '#a04000', 'https://timerex.net/s/Listening/2a9a2610');

-- Availability rows look like:
-- insert into teacher_availability (teacher_id, day_of_week, slot_time)
-- select id, 0, '07:00:00' from teachers where name = 'Kiyo';
```
