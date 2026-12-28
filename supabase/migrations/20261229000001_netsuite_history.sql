-- ════════════════════════════════════════════════════════════════════
-- 0011 · NetSuite Supporter: lịch sử thao tác và code đã lưu
-- - Lịch sử: người dùng xem / xóa được của mình; quản trị viên xem được của mọi người (ns_admin_history).
-- - Code đã lưu: chỉ chủ nhân xem được.
-- - Lịch sử chỉ nhận các khóa trong danh sách bên dưới: không có giá trị field, tên khách, mã hàng.
--   Số đơn (doc) chỉ được giữ khi người dùng tự bật log_docs; kiểm tra tại đây chứ không chỉ ở giao diện.
-- - Tự xóa sau 180 ngày.
-- ════════════════════════════════════════════════════════════════════

alter table tools.ns_access
  add column log_on boolean not null default true,
  add column log_docs boolean not null default false;

create table tools.ns_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now(),
  action text not null check (action in ('scan', 'copy_fields', 'open_xml', 'deployments', 'analyze', 'generate', 'order', 'go', 'crawl', 'copy_json', 'export_csv')),
  detail jsonb not null default '{}' check (pg_column_size(detail) < 16384)
);
create index on tools.ns_history (user_id, id desc);

create table tools.ns_snippets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  script_type text not null default '' check (char_length(script_type) <= 60),
  entry text not null default '' check (char_length(entry) <= 60),
  code text not null check (char_length(code) between 1 and 100000),
  created_at timestamptz not null default now()
);
create index on tools.ns_snippets (user_id, created_at desc);

alter table tools.ns_history enable row level security;
alter table tools.ns_snippets enable row level security;
grant all on tools.ns_history, tools.ns_snippets to service_role;

-- Chỉ giữ các khóa đã biết, đúng kiểu và có giới hạn độ dài
create or replace function tools.clean_detail(d jsonb, p_docs boolean) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(e.key, e.value), '{}')
  from jsonb_each(case when jsonb_typeof(d) = 'object' then d else '{}' end) e
  where (e.key in ('record', 'script', 'entry', 'button') and jsonb_typeof(e.value) = 'string' and length(e.value::text) <= 100)
     or (e.key = 'count' and jsonb_typeof(e.value) = 'number')
     or (e.key = 'fields' and jsonb_typeof(e.value) = 'array' and length(e.value::text) <= 8000 and not jsonb_path_exists(e.value, 'strict $[*] ? (@.type() != "string")'))
     or (e.key = 'doc' and p_docs and jsonb_typeof(e.value) = 'string' and length(e.value::text) <= 100)
$$;

-- Người giữ mã thiết bị còn hiệu lực (null nếu hết hạn / bị thu hồi)
create or replace function tools.token_user(p_token text) returns uuid
language sql stable security definer set search_path = '' as $$
  select d.user_id from tools.ns_devices d join tools.ns_access a on a.user_id = d.user_id
  where d.token_hash = tools.hash_token(p_token) and d.expires_at > now() and a.status = 'approved'
$$;

-- ── Máy chủ LeoEdu gọi thay extension (bằng mã thiết bị) ──

-- Như bản 0010, trả thêm hai lựa chọn lưu lịch sử
create or replace function public.ns_check_token(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_dev tools.ns_devices; v_acc tools.ns_access;
begin
  select * into v_dev from tools.ns_devices where token_hash = tools.hash_token(p_token);
  if v_dev.user_id is null or v_dev.expires_at <= now() then return jsonb_build_object('ok', false, 'reason', 'expired'); end if;
  select * into v_acc from tools.ns_access where user_id = v_dev.user_id;
  if v_acc.status is distinct from 'approved' then return jsonb_build_object('ok', false, 'reason', 'revoked'); end if;
  if v_dev.last_seen_at < now() - interval '5 minutes' then
    update tools.ns_devices set last_seen_at = now() where user_id = v_dev.user_id and device_id = v_dev.device_id;
  end if;
  return jsonb_build_object('ok', true, 'log_on', v_acc.log_on, 'log_docs', v_acc.log_docs);
end $$;

-- Ghi tối đa 50 thao tác một lần; thao tác lạ bị bỏ qua. Trả số dòng đã ghi.
create or replace function public.ns_log(p_token text, p_events jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := tools.token_user(p_token); v_acc tools.ns_access; v_count int;
begin
  if v_user is null then raise exception 'ns_not_approved' using errcode = '42501'; end if;
  if p_events is null or jsonb_typeof(p_events) <> 'array' or jsonb_array_length(p_events) > 50 then raise exception 'invalid events' using errcode = '22023'; end if;
  select * into v_acc from tools.ns_access where user_id = v_user;
  if not v_acc.log_on then return 0; end if;
  insert into tools.ns_history (user_id, action, detail)
  select v_user, x.e ->> 'action', tools.clean_detail(x.e -> 'detail', v_acc.log_docs)
  from jsonb_array_elements(p_events) with ordinality as x (e, ord)
  where x.e ->> 'action' in ('scan', 'copy_fields', 'open_xml', 'deployments', 'analyze', 'generate', 'order', 'go', 'crawl', 'copy_json', 'export_csv')
  order by x.ord;
  get diagnostics v_count = row_count;
  delete from tools.ns_history where user_id = v_user and at < now() - interval '180 days';
  return v_count;
end $$;

create or replace function public.ns_save_snippet(p_token text, p_title text, p_type text, p_entry text, p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := tools.token_user(p_token); v_id uuid;
begin
  if v_user is null then raise exception 'ns_not_approved' using errcode = '42501'; end if;
  if (select count(*) from tools.ns_snippets where user_id = v_user) >= 500 then raise exception 'ns_snippet_limit' using errcode = '54000'; end if;
  insert into tools.ns_snippets (user_id, title, script_type, entry, code)
  values (v_user, left(coalesce(nullif(btrim(p_title), ''), 'Code chưa đặt tên'), 120), coalesce(p_type, ''), coalesce(p_entry, ''), p_code)
  returning id into v_id;
  return v_id;
end $$;

-- ── Người dùng (phiên đăng nhập LeoEdu) ──

-- Trang đầu: p_before = null; trang sau: id nhỏ nhất đã có
create or replace function public.ns_my_history(p_before bigint default null, p_action text default null, p_limit int default 50) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'at', h.at, 'action', h.action, 'detail', h.detail) order by h.id desc), '[]')
  from (select * from tools.ns_history
        where user_id = auth.uid() and (p_before is null or id < p_before) and (p_action is null or action = p_action)
        order by id desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) h
$$;

create or replace function public.ns_clear_history() returns int
language sql security definer set search_path = '' as $$
  with d as (delete from tools.ns_history where user_id = auth.uid() returning 1) select count(*)::int from d
$$;

create or replace function public.ns_my_log_prefs() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('log_on', a.log_on, 'log_docs', a.log_docs) from tools.ns_access a where a.user_id = auth.uid()
$$;

-- Tắt lưu số đơn thì xóa luôn số đơn đã lưu trước đó
create or replace function public.ns_set_log_prefs(p_on boolean, p_docs boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update tools.ns_access set log_on = p_on, log_docs = p_docs where user_id = auth.uid();
  if not p_docs then update tools.ns_history set detail = detail - 'doc' where user_id = auth.uid() and detail ? 'doc'; end if;
end $$;

create or replace function public.ns_my_snippets() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(s) - 'user_id' order by s.created_at desc), '[]') from tools.ns_snippets s where s.user_id = auth.uid()
$$;

create or replace function public.ns_delete_snippet(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from tools.ns_snippets where id = p_id and user_id = auth.uid()
$$;

-- ── Quản trị viên ──

-- Như bản 0010, thêm số thao tác 30 ngày, lần gần nhất và người dùng có đang tắt lịch sử không
create or replace function public.ns_admin_list() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not identity.has_role('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', a.user_id, 'email', u.email, 'name', p.display_name, 'status', a.status, 'note', a.note,
      'device_limit', a.device_limit, 'requested_at', a.requested_at, 'decided_at', a.decided_at, 'log_on', a.log_on,
      'devices', (select count(*) from tools.ns_devices d where d.user_id = a.user_id),
      'last_seen_at', (select max(d.last_seen_at) from tools.ns_devices d where d.user_id = a.user_id),
      'actions_30d', (select count(*) from tools.ns_history h where h.user_id = a.user_id and h.at > now() - interval '30 days'),
      'last_action_at', (select h.at from tools.ns_history h where h.user_id = a.user_id order by h.id desc limit 1)
    ) order by (a.status = 'pending') desc, a.requested_at desc), '[]')
    from tools.ns_access a join auth.users u on u.id = a.user_id left join identity.profiles p on p.user_id = a.user_id);
end $$;

-- Lịch sử của mọi người (kể cả chính quản trị viên), hoặc của một người nếu có p_user
create or replace function public.ns_admin_history(p_user uuid default null, p_action text default null, p_before bigint default null, p_limit int default 50) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not identity.has_role('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'at', h.at, 'action', h.action, 'detail', h.detail,
      'who', coalesce(nullif(p.display_name, ''), u.email)) order by h.id desc), '[]')
    from (select * from tools.ns_history
          where (p_user is null or user_id = p_user) and (p_action is null or action = p_action) and (p_before is null or id < p_before)
          order by id desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) h
    join auth.users u on u.id = h.user_id left join identity.profiles p on p.user_id = h.user_id);
end $$;

revoke execute on function tools.clean_detail(jsonb, boolean), tools.token_user(text) from public;
revoke execute on function public.ns_log(text, jsonb), public.ns_save_snippet(text, text, text, text, text), public.ns_my_history(bigint, text, int),
  public.ns_clear_history(), public.ns_my_log_prefs(), public.ns_set_log_prefs(boolean, boolean), public.ns_my_snippets(), public.ns_delete_snippet(uuid),
  public.ns_admin_history(uuid, text, bigint, int) from public, anon, authenticated;
grant execute on function public.ns_log(text, jsonb), public.ns_save_snippet(text, text, text, text, text) to anon, authenticated;
grant execute on function public.ns_my_history(bigint, text, int), public.ns_clear_history(), public.ns_my_log_prefs(),
  public.ns_set_log_prefs(boolean, boolean), public.ns_my_snippets(), public.ns_delete_snippet(uuid),
  public.ns_admin_history(uuid, text, bigint, int) to authenticated;

-- Xuất dữ liệu cá nhân: thêm lịch sử và code đã lưu
create or replace function public.export_my_data() returns jsonb
language sql stable security definer set search_path = '' as $$
  select tools.export_my_data_base() || jsonb_build_object('netsuite_supporter', jsonb_build_object(
    'access', (select to_jsonb(a) - 'decided_by' from tools.ns_access a where a.user_id = auth.uid()),
    'devices', (select coalesce(jsonb_agg(to_jsonb(d) - 'token_hash'), '[]') from tools.ns_devices d where d.user_id = auth.uid()),
    'history', (select coalesce(jsonb_agg(to_jsonb(h) - 'user_id' order by h.id), '[]') from tools.ns_history h where h.user_id = auth.uid()),
    'snippets', (select coalesce(jsonb_agg(to_jsonb(s) - 'user_id'), '[]') from tools.ns_snippets s where s.user_id = auth.uid())))
$$;
