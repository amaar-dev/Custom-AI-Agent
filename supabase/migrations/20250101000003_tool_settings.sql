-- Tool settings are intentionally separate from message persistence.
-- Existing conversations keep NULL overrides and inherit user defaults.

alter table public.conversations
  add column if not exists tool_settings jsonb;

create table if not exists public.user_tool_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tool_settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_tool_settings enable row level security;

drop policy if exists "user_tool_settings_read_own" on public.user_tool_settings;
drop policy if exists "user_tool_settings_insert_own" on public.user_tool_settings;
drop policy if exists "user_tool_settings_update_own" on public.user_tool_settings;

create policy "user_tool_settings_read_own"
  on public.user_tool_settings for select to authenticated
  using (user_id = auth.uid());

create policy "user_tool_settings_insert_own"
  on public.user_tool_settings for insert to authenticated
  with check (user_id = auth.uid());

create policy "user_tool_settings_update_own"
  on public.user_tool_settings for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
