-- Kiểm thử lịch sử NetSuite Supporter: lọc dữ liệu, số đơn chỉ lưu khi bật, cách ly giữa hai người, thu hồi
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a4', 'a4@example.com'), ('00000000-0000-0000-0000-0000000000b4', 'b4@example.com');
insert into tools.ns_access (user_id, status) values
  ('00000000-0000-0000-0000-0000000000a4', 'approved'), ('00000000-0000-0000-0000-0000000000b4', 'approved');
create temp table t (k text primary key, v text); grant all on t to authenticated, anon;
create function pg_temp.fails(q text, want text) returns void language plpgsql as $$
begin
  execute q;
  raise exception 'phải lỗi: %', q;
exception when others then
  if sqlerrm not like '%' || want || '%' then raise; end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a4', true);
insert into t values ('a', public.ns_pair_device('20000000-0000-0000-0000-000000000001'));

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$ declare tok text := (select v from t where k = 'a'); begin
  assert public.ns_check_token(tok) = '{"ok": true, "log_on": true, "log_docs": false, "prefs": {}}';
  assert public.ns_log(tok, '[{"action":"order","detail":{"record":"SalesOrd","doc":"SO1","customer":"ACME","count":"x"}},{"action":"hack"},
    {"action":"generate","detail":{"script":"ClientScript","fields":["entity"]}},{"action":"generate","detail":{"fields":[{"value":"ACME"}]}},{"action":"scan","detail":7}]') = 4;
  perform pg_temp.fails($q$select public.ns_log('x', '[]')$q$, 'ns_not_approved');
  perform pg_temp.fails(format('select public.ns_log(%L, %L)', tok, '{}'), 'invalid events');
  perform pg_temp.fails('select public.ns_my_history()', 'permission denied');
  perform public.ns_save_snippet(tok, ' ', 'ClientScript', 'pageInit', 'define([])');
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a4', true);
do $$ declare h jsonb := public.ns_my_history(); begin
  assert jsonb_array_length(h) = 4;
  assert h #> '{3,detail}' = '{"record": "SalesOrd"}', 'bỏ số đơn, khóa lạ và giá trị sai kiểu';
  assert h #> '{2,detail,fields}' = '["entity"]';
  assert h #> '{1,detail}' = '{}', 'mảng field chỉ nhận chuỗi';
  assert jsonb_array_length(public.ns_my_history((h #>> '{1,id}')::bigint)) = 2, 'trang sau';
  assert jsonb_array_length(public.ns_my_history(null, 'scan')) = 1, 'lọc';
  assert public.ns_my_snippets() #>> '{0,title}' = 'Code chưa đặt tên';
  assert jsonb_array_length(public.export_my_data() #> '{netsuite_supporter,history}') = 4;
  -- Bật số đơn, ghi, rồi tắt: số đơn cũ bị xóa
  perform public.ns_set_log_prefs(true, true);
  perform public.ns_log((select v from t where k = 'a'), '[{"action":"order","detail":{"doc":"SO2"}}]');
  assert public.ns_my_history() #>> '{0,detail,doc}' = 'SO2';
  perform public.ns_set_log_prefs(false, false);
  assert public.ns_my_history() #> '{0,detail}' = '{}';
  assert public.ns_log((select v from t where k = 'a'), '[{"action":"scan"}]') = 0, 'đã tắt lịch sử';
end $$;

-- Người khác không thấy, không xóa được
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b4', true);
do $$ begin
  assert public.ns_my_history() = '[]' and public.ns_my_snippets() = '[]' and public.ns_clear_history() = 0;
  perform pg_temp.fails('select * from tools.ns_history', 'permission denied');
  perform pg_temp.fails('select public.ns_admin_history()', 'forbidden');
end $$;
reset role;

-- Quản trị viên thấy lịch sử của mọi người, kể cả của mình; lọc theo người; không có code đã lưu
insert into identity.user_roles (user_id, role_key) values ('00000000-0000-0000-0000-0000000000b4', 'admin');
set local role authenticated;
do $$ declare h jsonb; tok text := public.ns_pair_device('20000000-0000-0000-0000-000000000002'); begin
  perform public.ns_log(tok, '[{"action":"scan"}]');
  h := public.ns_admin_history();
  assert jsonb_array_length(h) = 6 and h #>> '{0,who}' like 'b4%' and h #>> '{1,who}' like 'a4%', h::text;
  assert jsonb_array_length(public.ns_admin_history('00000000-0000-0000-0000-0000000000a4')) = 5;
  assert jsonb_array_length(public.ns_admin_history(p_action => 'scan', p_limit => 1)) = 1;
  assert (select (x ->> 'actions_30d')::int = 5 and not (x ->> 'log_on')::boolean from jsonb_array_elements(public.ns_admin_list()) x where x ->> 'email' = 'a4@example.com');
end $$;
reset role;
do $$ declare s uuid := (select id from tools.ns_snippets limit 1); begin
  perform public.ns_delete_snippet(s);
  assert exists (select 1 from tools.ns_snippets where id = s), 'không xóa được code của người khác';
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a4', true);
  perform public.ns_delete_snippet(s);
  assert not exists (select 1 from tools.ns_snippets where id = s);
  assert public.ns_clear_history() = 5;
  update tools.ns_access set status = 'revoked', log_on = true where user_id = auth.uid();
end $$;
select pg_temp.fails($q$select public.ns_log((select v from t where k = 'a'), '[{"action":"scan"}]')$q$, 'ns_not_approved');
rollback;
select 'ALL TESTS PASSED';
