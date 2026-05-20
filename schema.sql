-- ============================================================
-- Workout Tracker – Supabase Schema
-- Run this in the Supabase SQL Editor (Dashboard → SQL Editor)
-- ============================================================

-- 1. Create the workout_logs table
create table if not exists workout_logs (
  id          uuid primary key default gen_random_uuid(),
  exercise_id text    not null,
  log_date    date    not null,
  value       text    not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  -- One entry per exercise per day
  unique (exercise_id, log_date)
);

-- 2. Index for fast lookups by exercise
create index if not exists idx_workout_logs_exercise_id
  on workout_logs (exercise_id);

-- 3. Auto-update updated_at on row changes
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace trigger trg_workout_logs_updated_at
  before update on workout_logs
  for each row execute procedure set_updated_at();

-- 4. Enable Row Level Security
alter table workout_logs enable row level security;

-- 5. Allow all operations via the anon key (personal app, single user)
--    If you want to add auth later, tighten these policies.
create policy "allow_select" on workout_logs for select using (true);
create policy "allow_insert" on workout_logs for insert with check (true);
create policy "allow_update" on workout_logs for update using (true) with check (true);
create policy "allow_delete" on workout_logs for delete using (true);
