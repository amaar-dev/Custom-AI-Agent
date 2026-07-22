-- Fix message_embeddings RLS policy to match messages table pattern
-- Separate policies for each command type instead of FOR ALL

drop policy if exists "message_embeddings_owner_select" on public.message_embeddings;
drop policy if exists "message_embeddings_owner_insert" on public.message_embeddings;
drop policy if exists "message_embeddings_owner_update" on public.message_embeddings;
drop policy if exists "message_embeddings_owner_delete" on public.message_embeddings;

-- SELECT: allow viewing embeddings for conversations owned by the user
create policy "message_embeddings_owner_select"
  on public.message_embeddings
  for select
  to authenticated
  using (
    exists (
      select 1
        from public.conversations c
       where c.id = message_embeddings.conversation_id
         and c.user_id = auth.uid()
    )
  );

-- INSERT: allow inserting embeddings for messages in conversations owned by the user
create policy "message_embeddings_owner_insert"
  on public.message_embeddings
  for insert
  to authenticated
  with check (
    exists (
      select 1
        from public.conversations c
       where c.id = message_embeddings.conversation_id
         and c.user_id = auth.uid()
    )
  );

-- UPDATE: allow updating embeddings for conversations owned by the user
create policy "message_embeddings_owner_update"
  on public.message_embeddings
  for update
  to authenticated
  using (
    exists (
      select 1
        from public.conversations c
       where c.id = message_embeddings.conversation_id
         and c.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
        from public.conversations c
       where c.id = message_embeddings.conversation_id
         and c.user_id = auth.uid()
    )
  );

-- DELETE: allow deleting embeddings for conversations owned by the user
create policy "message_embeddings_owner_delete"
  on public.message_embeddings
  for delete
  to authenticated
  using (
    exists (
      select 1
        from public.conversations c
       where c.id = message_embeddings.conversation_id
         and c.user_id = auth.uid()
    )
  );