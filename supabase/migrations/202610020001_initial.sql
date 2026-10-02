-- Apply to a new Supabase project only. Demo evidence is never uploaded by this migration.
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id),
  name text not null check (length(name) between 1 and 100),
  created_at timestamptz not null default now()
);
create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (workspace_id,user_id)
);
-- SECURITY DEFINER avoids recursive member policies; access is still tied to auth.uid().
create function public.is_workspace_member(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.workspaces where id = target and owner_id = auth.uid())
    or exists(select 1 from public.workspace_members where workspace_id = target and user_id = auth.uid());
$$;
create function public.is_workspace_owner(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.workspaces where id = target and owner_id = auth.uid());
$$;
revoke all on function public.is_workspace_member(uuid), public.is_workspace_owner(uuid) from public, anon;
grant execute on function public.is_workspace_member(uuid), public.is_workspace_owner(uuid) to authenticated, service_role;

create table public.sources (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  platform text not null check (platform in ('wechat','channels','xhs','douyin')),
  name text not null check (length(name) between 1 and 100),
  stable_id text,
  url text,
  state text not null default 'candidate' check (state in ('candidate','verified','paused')),
  target_interval_minutes smallint not null default 15 check (target_interval_minutes in (1,5,15)),
  discovery jsonb,
  created_at timestamptz not null default now(),
  unique(workspace_id,id), unique(workspace_id,platform,stable_id)
);
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  platform text not null check (platform in ('wechat','channels','xhs','douyin')),
  dataset text not null check (dataset in ('snapshot','demo','live')),
  native_user_id text,
  latest_name text not null,
  intent_score smallint check (intent_score between 0 and 100),
  analysis jsonb not null default '{}'::jsonb,
  latest_message_at timestamptz,
  unique(workspace_id,id), unique(workspace_id,dataset,platform,native_user_id)
);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  source_id uuid not null,
  customer_id uuid not null,
  platform text not null check (platform in ('wechat','channels','xhs','douyin')),
  dataset text not null check (dataset in ('snapshot','demo','live')),
  kind text not null check (kind in ('post','comment','reply')),
  native_id text not null,
  post_id text not null,
  parent_id text,
  author_name text not null,
  native_user_id text,
  body text not null,
  post_title text not null,
  source_url text,
  published_at timestamptz,
  collected_at timestamptz not null default now(),
  category text not null check (category in ('purchase','inquiry','owner','property','rental','other','unclassified')),
  intent_score smallint check (intent_score between 0 and 100),
  evidence jsonb not null default '{}'::jsonb,
  foreign key (workspace_id,source_id) references public.sources(workspace_id,id),
  foreign key (workspace_id,customer_id) references public.customers(workspace_id,id),
  unique(workspace_id,dataset,platform,post_id,kind,native_id)
);
create index messages_latest on public.messages(workspace_id,published_at desc nulls last,collected_at desc);
create index messages_customer on public.messages(workspace_id,customer_id,published_at desc nulls last);
create table public.subscriptions (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  stripe_customer_id text not null,
  stripe_subscription_id text not null unique,
  stripe_price_id text not null,
  plan text not null check (plan in ('standard','fast','realtime')),
  status text not null check (status in ('incomplete','incomplete_expired','trialing','active','past_due','canceled','unpaid','paused')),
  current_period_end timestamptz not null,
  last_event_created bigint not null,
  updated_at timestamptz not null default now()
);
create table public.stripe_events (
  event_id text primary key,
  workspace_id uuid not null references public.workspaces(id),
  event_created bigint not null,
  received_at timestamptz not null default now()
);

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.sources enable row level security;
alter table public.customers enable row level security;
alter table public.messages enable row level security;
alter table public.subscriptions enable row level security;
alter table public.stripe_events enable row level security;
create policy workspaces_read on public.workspaces for select to authenticated using (public.is_workspace_member(id));
create policy workspaces_create on public.workspaces for insert to authenticated with check (owner_id = auth.uid());
create policy workspaces_update on public.workspaces for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy members_read on public.workspace_members for select to authenticated using (public.is_workspace_member(workspace_id));
create policy members_add on public.workspace_members for insert to authenticated with check (public.is_workspace_owner(workspace_id));
create policy members_remove on public.workspace_members for delete to authenticated using (public.is_workspace_owner(workspace_id));
create policy sources_read on public.sources for select to authenticated using (public.is_workspace_member(workspace_id));
create policy sources_add on public.sources for insert to authenticated with check (public.is_workspace_member(workspace_id));
create policy sources_update on public.sources for update to authenticated using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy sources_remove on public.sources for delete to authenticated using (public.is_workspace_member(workspace_id));
create policy customers_read on public.customers for select to authenticated using (public.is_workspace_member(workspace_id));
create policy messages_read on public.messages for select to authenticated using (public.is_workspace_member(workspace_id));
create policy subscriptions_read on public.subscriptions for select to authenticated using (public.is_workspace_member(workspace_id));
-- Authenticated users cannot write scoring, messages, subscriptions or webhook receipts.
revoke all on public.workspaces, public.workspace_members, public.sources, public.customers, public.messages, public.subscriptions, public.stripe_events from anon, authenticated;
grant select,insert,update on public.workspaces to authenticated;
grant select,insert,delete on public.workspace_members to authenticated;
grant select,insert,update,delete on public.sources to authenticated;
grant select on public.customers,public.messages,public.subscriptions to authenticated;
grant all on public.workspaces,public.workspace_members,public.sources,public.customers,public.messages,public.subscriptions,public.stripe_events to service_role;

create function public.apply_stripe_subscription_event(
  p_event_id text, p_event_created bigint, p_workspace_id uuid,
  p_subscription_id text, p_customer_id text, p_price_id text, p_plan text,
  p_status text, p_period_end timestamptz
) returns text language plpgsql security definer set search_path = '' as $$
declare existing public.subscriptions;
begin
  -- Workspace lock serializes events and the receipt/state commit is one transaction.
  perform 1 from public.workspaces where id = p_workspace_id for update;
  if not found then raise exception 'workspace missing'; end if;
  insert into public.stripe_events(event_id,workspace_id,event_created)
    values(p_event_id,p_workspace_id,p_event_created) on conflict(event_id) do nothing;
  if not found then return 'duplicate'; end if;
  select * into existing from public.subscriptions where workspace_id = p_workspace_id;
  if found then
    if p_event_created < existing.last_event_created then return 'stale'; end if;
    if existing.stripe_subscription_id <> p_subscription_id and existing.status not in ('canceled','incomplete_expired') then
      raise exception 'workspace already has a subscription';
    end if;
  end if;
  insert into public.subscriptions(workspace_id,stripe_customer_id,stripe_subscription_id,stripe_price_id,plan,status,current_period_end,last_event_created)
    values(p_workspace_id,p_customer_id,p_subscription_id,p_price_id,p_plan,p_status,p_period_end,p_event_created)
    on conflict(workspace_id) do update set stripe_customer_id = excluded.stripe_customer_id,
      stripe_subscription_id = excluded.stripe_subscription_id, stripe_price_id = excluded.stripe_price_id,
      plan = excluded.plan, status = excluded.status, current_period_end = excluded.current_period_end,
      last_event_created = excluded.last_event_created, updated_at = now();
  return 'applied';
end;
$$;
revoke all on function public.apply_stripe_subscription_event(text,bigint,uuid,text,text,text,text,text,timestamptz) from public, anon, authenticated;
grant execute on function public.apply_stripe_subscription_event(text,bigint,uuid,text,text,text,text,text,timestamptz) to service_role;
