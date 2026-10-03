-- Collection and viewing are independent of Stripe subscriptions.
create table public.collector_records (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  record_id text not null,
  platform text not null check (platform in ('wechat','channels','xhs','douyin')),
  potential_intent boolean,
  payload jsonb not null,
  collected_at timestamptz not null default now(),
  primary key (workspace_id,record_id)
);
create table public.collector_sources (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  source_id text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (workspace_id,source_id)
);
alter table public.collector_records enable row level security;
alter table public.collector_sources enable row level security;
revoke all on public.collector_records,public.collector_sources from anon;
grant select on public.collector_records,public.collector_sources to authenticated;
grant all on public.collector_records,public.collector_sources to service_role;
create policy collector_records_member_read on public.collector_records for select to authenticated
  using (public.is_workspace_member(workspace_id));
create policy collector_sources_member_read on public.collector_sources for select to authenticated
  using (public.is_workspace_member(workspace_id));

create or replace function public.sync_collector_snapshot(p_workspace uuid,p_records jsonb,p_sources jsonb)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if jsonb_typeof(p_records)<>'array' or jsonb_typeof(p_sources)<>'array' then raise exception 'invalid snapshot'; end if;
  insert into public.collector_records(workspace_id,record_id,platform,potential_intent,payload,collected_at)
    select p_workspace,r->>'id',r->>'platform',(r->>'potentialIntent')::boolean,r,coalesce((r->>'collectedAt')::timestamptz,(r->>'collectedOn')::timestamptz)
    from jsonb_array_elements(p_records) r
    on conflict(workspace_id,record_id) do update set payload=excluded.payload,potential_intent=excluded.potential_intent,collected_at=excluded.collected_at;
  insert into public.collector_sources(workspace_id,source_id,payload)
    select p_workspace,s->>'id',s from jsonb_array_elements(p_sources) s
    on conflict(workspace_id,source_id) do update set payload=excluded.payload,updated_at=now();
  delete from public.collector_sources where workspace_id=p_workspace
    and source_id not in(select s->>'id' from jsonb_array_elements(p_sources) s);
end; $$;
revoke all on function public.sync_collector_snapshot(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.sync_collector_snapshot(uuid,jsonb,jsonb) to service_role;
