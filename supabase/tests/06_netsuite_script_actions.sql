\set ON_ERROR_STOP on
begin;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a6', 'a6@example.com');
insert into tools.ns_access (user_id, status) values ('00000000-0000-0000-0000-0000000000a6', 'approved');
insert into tools.ns_devices (user_id, device_id, token_hash, expires_at) values ('00000000-0000-0000-0000-0000000000a6', gen_random_uuid(), tools.hash_token('tok6'), now() + interval '1 day');
set local role anon;
do $$ begin
  assert public.ns_log('tok6', '[{"action":"scripts","detail":{"count":3}},{"action":"view_script","detail":{"script":"CLIENT","entry":"customscript_x","code":"secret"}},{"action":"convert"},{"action":"advanced","detail":{"button":"Giải thích code"}},{"action":"other"}]') = 4;
end $$;
reset role;
do $$ begin
  assert (select detail from tools.ns_history where action = 'view_script' and user_id = '00000000-0000-0000-0000-0000000000a6') = '{"script":"CLIENT","entry":"customscript_x"}', 'không lưu code';
end $$;
rollback;
select 'ALL TESTS PASSED';
