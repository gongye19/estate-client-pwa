-- Run against a new project using an administrative SQL connection. All test
-- users and preferences are rolled back. No passwords, sessions or emails.
begin;
select set_config('estate.test_a', gen_random_uuid()::text, true);
select set_config('estate.test_b', gen_random_uuid()::text, true);
insert into auth.users(id, aud, role, email, raw_app_meta_data, raw_user_meta_data)
values (current_setting('estate.test_a')::uuid, 'authenticated', 'authenticated', 'rls-a-' || current_setting('estate.test_a') || '@example.invalid', '{}'::jsonb, '{}'::jsonb),
       (current_setting('estate.test_b')::uuid, 'authenticated', 'authenticated', 'rls-b-' || current_setting('estate.test_b') || '@example.invalid', '{}'::jsonb, '{}'::jsonb);
set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('estate.test_a'), true);
select public.set_personal_message('cloud-test-1', true, null);
select public.set_personal_message('cloud-test-2', true, null);
insert into public.personal_monitors(platform,stable_id) values ('xhs','cloud-test-sale-account');
select set_config('request.jwt.claim.sub', current_setting('estate.test_b'), true);
do $$ begin
  if exists(select 1 from public.personal_messages) or exists(select 1 from public.personal_monitors) then raise exception 'Cross-user data leak'; end if;
  begin
    insert into public.personal_messages(user_id,message_id,saved) values(current_setting('estate.test_a')::uuid,'forged-owner',true);
    raise exception 'Cross-user insert succeeded';
  exception when insufficient_privilege then null; end;
end $$;
select public.set_personal_message('cloud-test-1', true, null);
delete from public.personal_messages where message_id='cloud-test-2';
delete from public.personal_monitors where stable_id='cloud-test-sale-account';
select set_config('request.jwt.claim.sub', current_setting('estate.test_a'), true);
do $$ begin
  if not exists(select 1 from public.personal_messages where message_id='cloud-test-2') or not exists(select 1 from public.personal_monitors where stable_id='cloud-test-sale-account') then raise exception 'Cross-user delete succeeded'; end if;
  begin
    update public.personal_messages set user_id=current_setting('estate.test_b')::uuid where message_id='cloud-test-2';
    raise exception 'Owner reassignment succeeded';
  exception when insufficient_privilege then null; end;
end $$;
select public.set_personal_message('cloud-test-1', false, null);
select public.set_personal_message('cloud-test-1', null, true);
do $$ begin
  if not exists(select 1 from public.personal_messages where message_id='cloud-test-1' and saved is false and is_read is true) then raise exception 'Read update resurrected favorite'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform 1 from public.personal_messages; raise exception 'Anonymous table access succeeded'; exception when insufficient_privilege then null; end;
  begin perform public.set_personal_message('anonymous',true,null); raise exception 'Anonymous RPC succeeded'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'personal RLS and atomic updates passed; test data rolled back' as result;
rollback;
