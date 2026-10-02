-- Cadence is a service-side subscription policy, never an editable source setting.
alter table public.sources drop column target_interval_minutes;
create view public.source_monitoring_schedule with (security_invoker = true) as
select s.id as source_id, s.workspace_id, sub.plan,
  case when s.state = 'verified' and sub.status in ('active','trialing') and sub.current_period_end > now()
    then case sub.plan when 'standard' then 15 when 'fast' then 5 when 'realtime' then 1 end
    else null end as target_interval_minutes
from public.sources s left join public.subscriptions sub on sub.workspace_id = s.workspace_id;
revoke all on public.source_monitoring_schedule from public, anon, authenticated;
grant select on public.source_monitoring_schedule to service_role;
