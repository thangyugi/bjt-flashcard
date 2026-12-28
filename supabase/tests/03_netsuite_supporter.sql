-- Kiểm thử NetSuite Supporter: duyệt, thu hồi, giới hạn thiết bị, mã thiết bị, quyền quản trị
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a3', 'admin3@example.com'),
  ('00000000-0000-0000-0000-0000000000b3', 'user3@example.com');
insert into identity.user_roles (user_id, role_key) values ('00000000-0000-0000-0000-0000000000a3', 'admin');
create temp table t (k text primary key, v text); grant all on t to authenticated, anon;

create function pg_temp.fails(q text, want text) returns void language plpgsql as $$
begin
  execute q;
  raise exception 'phải lỗi: %', q;
exception when others then
  if sqlerrm not like '%' || want || '%' then raise; end if;
end $$;

-- ── Người dùng thường ──
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b3', true);
do $$ begin
  assert public.ns_my_access() ->> 'status' = 'none';
  perform pg_temp.fails($q$select public.ns_pair_device('10000000-0000-0000-0000-000000000001')$q$, 'ns_not_approved');
  assert public.ns_request_access('dự án A') = 'pending';
  perform pg_temp.fails($q$select public.ns_pair_device('10000000-0000-0000-0000-000000000001')$q$, 'ns_not_approved');
  perform pg_temp.fails('select public.ns_admin_list()', 'forbidden');
  perform pg_temp.fails($q$select public.ns_admin_set('00000000-0000-0000-0000-0000000000b3', 'approved', null)$q$, 'forbidden');
  perform pg_temp.fails($q$update tools.ns_access set status = 'approved'$q$, 'permission denied');
end $$;

-- ── Quản trị viên duyệt, giới hạn 1 thiết bị ──
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', true);
do $$ begin
  assert public.ns_admin_list() #>> '{0,email}' = 'user3@example.com';
  perform public.ns_admin_set('00000000-0000-0000-0000-0000000000b3', 'approved', 1);
  assert public.ns_request_access() = 'approved', 'quản trị viên được duyệt luôn';
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b3', true);
insert into t values ('old', public.ns_pair_device('10000000-0000-0000-0000-000000000001', 'Chrome'));
insert into t values ('new', public.ns_pair_device('10000000-0000-0000-0000-000000000001', 'Chrome'));
do $$ begin
  perform pg_temp.fails($q$select public.ns_pair_device('10000000-0000-0000-0000-000000000002')$q$, 'ns_device_limit');
  assert public.export_my_data() #>> '{netsuite_supporter,devices,0,label}' = 'Chrome';
  assert not (public.export_my_data() #> '{netsuite_supporter,devices,0}' ? 'token_hash');
  assert public.export_my_data() ? 'profile', 'giữ phần xuất cũ';
end $$;

-- ── Mã thiết bị: anon kiểm tra được mã, không gọi được hàm khác ──
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$ begin
  assert (public.ns_check_token((select v from t where k = 'new')) ->> 'ok')::boolean;
  assert not (public.ns_check_token((select v from t where k = 'old')) ->> 'ok')::boolean, 'bật lại thì mã cũ hết hiệu lực';
  assert not (public.ns_check_token('x') ->> 'ok')::boolean;
  assert not (public.ns_check_token(null) ->> 'ok')::boolean;
  perform pg_temp.fails('select public.ns_my_access()', 'permission denied');
  perform pg_temp.fails('select public.ns_admin_list()', 'permission denied');
  perform public.ns_sign_out((select v from t where k = 'new'));
  assert not (public.ns_check_token((select v from t where k = 'new')) ->> 'ok')::boolean, 'tắt thì mã hết hiệu lực';
end $$;

-- ── Thu hồi có hiệu lực ngay, không tự xin lại được ──
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b3', true);
update t set v = public.ns_pair_device('10000000-0000-0000-0000-000000000001') where k = 'new';
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', true);
select public.ns_admin_set('00000000-0000-0000-0000-0000000000b3', 'revoked', 1);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b3', true);
do $$ begin
  assert public.ns_check_token((select v from t where k = 'new')) ->> 'reason' = 'revoked', 'thu hồi';
  assert public.ns_request_access() = 'revoked';
  perform pg_temp.fails($q$select public.ns_pair_device('10000000-0000-0000-0000-000000000001')$q$, 'ns_not_approved');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', true);
select public.ns_admin_set('00000000-0000-0000-0000-0000000000b3', 'approved', null);
do $$ begin assert public.ns_check_token((select v from t where k = 'new')) ->> 'reason' = 'expired', 'cho phép lại thì mã cũ vẫn chết'; end $$;
reset role;
delete from auth.users where id = '00000000-0000-0000-0000-0000000000b3';
do $$ begin assert not exists (select 1 from tools.ns_access where user_id = '00000000-0000-0000-0000-0000000000b3'); end $$;
rollback;
select 'ALL TESTS PASSED';
