-- Kiểm thử dự án NetSuite Supporter: cách ly, chống ghi đè, thu hồi, cài đặt theo tài khoản
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a5', 'a5@example.com'), ('00000000-0000-0000-0000-0000000000b5', 'b5@example.com'), ('00000000-0000-0000-0000-0000000000c5', 'c5@example.com');
insert into tools.ns_access (user_id, status) values
  ('00000000-0000-0000-0000-0000000000a5', 'approved'), ('00000000-0000-0000-0000-0000000000b5', 'approved'), ('00000000-0000-0000-0000-0000000000c5', 'pending');
insert into identity.user_roles (user_id, role_key) values ('00000000-0000-0000-0000-0000000000b5', 'admin');
create temp table t (k text primary key, v text); grant all on t to authenticated, anon;
create function pg_temp.fails(q text, want text) returns void language plpgsql as $$
begin
  execute q;
  raise exception 'phải lỗi: %', q;
exception when others then
  if sqlerrm not like '%' || want || '%' then raise; end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a5', true);
insert into t values ('a', public.ns_pair_device('20000000-0000-0000-0000-000000000005'));
insert into t values ('p', public.ns_create_project('Dự án A', 'yêu cầu', '{"key":"x"}', '{"src/a.js":"1"}'));
do $$ declare p uuid := (select v from t where k = 'p'); begin
  assert public.ns_save_project(p, 1, 'Dự án A', '', '{}', '{"src/a.js":"2"}') = 2;
  perform pg_temp.fails(format('select public.ns_save_project(%L, 1, %L, %L, %L, %L)', p, 'x', '', '{}', '{}'), 'ns_project_conflict');
  perform public.ns_mark_step(p, 'field:x', true);
  assert public.ns_project(p) #>> '{files,src/a.js}' = '2' and public.ns_project(p) #> '{done}' = '{"field:x": true}' and public.ns_project(p) ->> 'rev' = '2';
  perform public.ns_set_prefs('{"theme":"dracula"}'); perform public.ns_set_prefs('{"tab":4}');
  assert public.ns_my_prefs() = '{"theme": "dracula", "tab": 4}';
  assert jsonb_array_length(public.export_my_data() #> '{netsuite_supporter,projects}') = 1;
end $$;

-- Quản trị viên / người khác không thấy, không sửa, không xóa được
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b5', true);
do $$ declare p uuid := (select v from t where k = 'p'); begin
  assert public.ns_projects() = '[]' and public.ns_project(p) is null;
  perform pg_temp.fails(format('select public.ns_save_project(%L, 2, %L, %L, %L, %L)', p, 'x', '', '{}', '{}'), 'ns_project_conflict');
  perform public.ns_delete_project(p); perform public.ns_mark_step(p, 'hack', true);
  perform pg_temp.fails('select * from tools.ns_projects', 'permission denied');
end $$;
-- Chưa duyệt
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c5', true);
select pg_temp.fails('select public.ns_projects()', 'ns_not_approved');
select pg_temp.fails($q$select public.ns_create_project('x', '', '{}', '{}')$q$, 'ns_not_approved');

-- Khung công cụ: bằng mã thiết bị
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$ declare tok text := (select v from t where k = 'a'); p uuid := (select v from t where k = 'p'); begin
  assert public.ns_token_projects(tok) #>> '{0,title}' = 'Dự án A' and public.ns_token_projects('x') = '[]';
  assert public.ns_token_project(tok, p) #> '{done}' = '{"field:x": true}' and public.ns_token_project('x', p) is null;
  perform public.ns_token_mark_step(tok, p, 'field:x', false); perform public.ns_token_mark_step('x', p, 'hack', true);
  assert public.ns_token_project(tok, p) #> '{done}' = '{}';
  perform public.ns_token_set_prefs(tok, '{"theme":"nord"}');
  assert public.ns_check_token(tok) #>> '{prefs,theme}' = 'nord';
  perform pg_temp.fails('select public.ns_projects()', 'permission denied');
end $$;
reset role;
update tools.ns_access set status = 'revoked' where user_id = '00000000-0000-0000-0000-0000000000a5';
do $$ begin assert public.ns_token_projects((select v from t where k = 'a')) = '[]'; end $$;
rollback;
select 'ALL TESTS PASSED';
