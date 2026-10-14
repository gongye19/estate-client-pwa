-- Personal preferences are independent of the shared, public collection cache.
create table public.personal_messages (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  message_id text not null check (length(message_id) between 1 and 500),
  saved boolean not null default false,
  is_read boolean not null default false,
  saved_at timestamptz not null default now(),
  primary key (user_id, message_id)
);
create index personal_messages_order on public.personal_messages(user_id, saved_at, message_id);
create table public.personal_monitors (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  platform text not null check (platform in ('wechat','channels','xhs','douyin')),
  stable_id text not null check (length(stable_id) between 1 and 500),
  created_at timestamptz not null default now(),
  primary key (user_id, platform, stable_id)
);
alter table public.personal_messages enable row level security;
alter table public.personal_monitors enable row level security;
create policy personal_messages_own on public.personal_messages to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy personal_monitors_own on public.personal_monitors to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.personal_messages, public.personal_monitors from public, anon, authenticated;
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.personal_messages, public.personal_monitors to authenticated;
grant all on public.personal_messages, public.personal_monitors to service_role;

-- Update one property of one message. Saving a favorite cannot overwrite a read
-- update from another phone, and removing a favorite leaves a tombstone.
create function public.set_personal_message(p_message_id text, p_saved boolean default null, p_read boolean default null)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_saved is null and p_read is null then raise exception 'Empty mutation'; end if;
  insert into public.personal_messages(user_id, message_id, saved, is_read)
    values(auth.uid(), p_message_id, coalesce(p_saved, false), coalesce(p_read, false))
  on conflict(user_id, message_id) do update set
    saved = coalesce(p_saved, personal_messages.saved),
    is_read = coalesce(p_read, personal_messages.is_read),
    saved_at = case when p_saved is true and not personal_messages.saved then now() else personal_messages.saved_at end;
end;
$$;
revoke all on function public.set_personal_message(text,boolean,boolean) from public, anon;
grant execute on function public.set_personal_message(text,boolean,boolean) to authenticated;
