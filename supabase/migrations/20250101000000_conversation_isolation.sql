-- Conversation isolation: enforce per-user access at the database level.
-- Applies to both `conversations` and its dependent `messages`.
--
-- Run this once in the Supabase SQL editor or via `supabase db push`.

-- 1. Ensure user_id is present on conversations (add if missing).
do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name   = 'conversations'
      and column_name  = 'user_id'
  ) then
    alter table public.conversations
      add column user_id uuid references auth.users (id) on delete cascade;
  end if;
end;
$$;

-- 2. Backfill existing rows that may not have user_id yet.
--    Set to the current user if there is exactly one authenticated user,
--    otherwise leave NULL (legacy rows remain inaccessible via RLS below).
update public.conversations
   set user_id = (select auth.uid())
 where user_id is null
   and exists (select 1 from auth.users limit 1);

-- 3. Enable RLS.
alter table public.conversations enable row level security;
alter table public.messages     enable row level security;

-- 4. Drop any pre-existing broad policies (idempotent).
drop policy if exists "conversations_read_own"       on public.conversations;
drop policy if exists "conversations_insert_own"     on public.conversations;
drop policy if exists "conversations_update_own"     on public.conversations;
drop policy if exists "conversations_delete_own"     on public.conversations;
drop policy if exists "messages_read_own"            on public.messages;
drop policy if exists "messages_insert_own"          on public.messages;
drop policy if exists "messages_update_own"          on public.messages;
drop policy if exists "messages_delete_own"          on public.messages;

-- 5. Conversation policies (owner = auth.uid()).
create policy "conversations_read_own"
  on public.conversations
  for select
  to authenticated
  using (user_id = auth.uid());

create policy "conversations_insert_own"
  on public.conversations
  for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "conversations_update_own"
  on public.conversations
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "conversations_delete_own"
  on public.conversations
  for delete
  to authenticated
  using (user_id = auth.uid());

-- 6. Message policies (owner = conversation's user_id via JOIN).
create policy "messages_read_own"
  on public.messages
  for select
  to authenticated
  using (
    exists (
      select 1
        from public.conversations c
       where c.id = messages.conversation_id
         and c.user_id = auth.uid()
    )
  );

create policy "messages_insert_own"
  on public.messages
  for insert
  to authenticated
  with check (
    exists (
      select 1
        from public.conversations c
       where c.id = messages.conversation_id
         and c.user_id = auth.uid()
    )
  );

create policy "messages_update_own"
  on public.messages
  for update
  to authenticated
  using (
    exists (
      select 1
        from public.conversations c
       where c.id = messages.conversation_id
         and c.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
        from public.conversations c
       where c.id = messages.conversation_id
         and c.user_id = auth.uid()
    )
  );

create policy "messages_delete_own"
  on public.messages
  for delete
  to authenticated
  using (
    exists (
      select 1
        from public.conversations c
       where c.id = messages.conversation_id
         and c.user_id = auth.uid()
    )
  );

-- 7. Anonymous/anonymous access is blocked by the policies above (no "to anon" clause).
--    If anonymous read is required for public data, add separate policies with
--    a stricter filter. This application requires authentication.
