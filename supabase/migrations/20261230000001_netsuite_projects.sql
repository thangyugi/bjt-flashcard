-- ════════════════════════════════════════════════════════════════════
-- 0012 · NetSuite Supporter: dự án code và cài đặt theo tài khoản
-- - Dự án (yêu cầu, file code, các bước đã xong) chỉ chủ nhân xem được, quản trị viên cũng không.
-- - rev tăng mỗi lần lưu: hai tab / hai máy cùng sửa thì bản lưu sau bị từ chối thay vì ghi đè.
-- - prefs: theme, cỡ chữ, định dạng code…; theo tài khoản nên không mất khi cập nhật, đổi máy hay cài lại.
-- ════════════════════════════════════════════════════════════════════

alter table tools.ns_access
  add column prefs jsonb not null default '{}' check (jsonb_typeof(prefs) = 'object' and pg_column_size(prefs) < 8192);

create table tools.ns_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  spec text not null default '' check (char_length(spec) <= 60000),
  config jsonb not null default '{}' check (jsonb_typeof(config) = 'object' and pg_column_size(config) < 32768),
  files jsonb not null default '{}' check (jsonb_typeof(files) = 'object' and octet_length(files::text) < 2000000),
  done jsonb not null default '{}' check (jsonb_typeof(done) = 'object' and pg_column_size(done) < 32768),
  rev int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on tools.ns_projects (user_id, updated_at desc);
alter table tools.ns_projects enable row level security;
grant all on tools.ns_projects to service_role;

create or replace function tools.approved() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from tools.ns_access where user_id = auth.uid() and status = 'approved') then raise exception 'ns_not_approved' using errcode = '42501'; end if;
  return auth.uid();
end $$;

-- ── Trang LeoEdu (phiên đăng nhập, tài khoản đã duyệt) ──

create or replace function public.ns_my_prefs() returns jsonb
language sql stable security definer set search_path = '' as $$
  select a.prefs from tools.ns_access a where a.user_id = auth.uid()
$$;

create or replace function public.ns_set_prefs(p jsonb) returns void
language sql security definer set search_path = '' as $$
  update tools.ns_access set prefs = prefs || p where user_id = tools.approved()
$$;

create or replace function public.ns_projects() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title, 'updated_at', p.updated_at,
    'files', (select count(*) from jsonb_object_keys(p.files))) order by p.updated_at desc), '[]')
  from tools.ns_projects p where p.user_id = tools.approved()
$$;

create or replace function public.ns_project(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(p) - 'user_id' from tools.ns_projects p where p.id = p_id and p.user_id = tools.approved()
$$;

create or replace function public.ns_create_project(p_title text, p_spec text, p_config jsonb, p_files jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := tools.approved(); v_id uuid;
begin
  if (select count(*) from tools.ns_projects where user_id = v_user) >= 100 then raise exception 'ns_project_limit' using errcode = '54000'; end if;
  insert into tools.ns_projects (user_id, title, spec, config, files) values (v_user, p_title, p_spec, p_config, p_files) returning id into v_id;
  return v_id;
end $$;

-- Trả rev mới; p_rev phải là rev đang có trong database
create or replace function public.ns_save_project(p_id uuid, p_rev int, p_title text, p_spec text, p_config jsonb, p_files jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := tools.approved(); v_rev int;
begin
  update tools.ns_projects set title = p_title, spec = p_spec, config = p_config, files = p_files, rev = rev + 1, updated_at = now()
  where id = p_id and user_id = v_user and rev = p_rev returning rev into v_rev;
  if v_rev is null then raise exception 'ns_project_conflict' using errcode = '40001'; end if;
  return v_rev;
end $$;

create or replace function public.ns_delete_project(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from tools.ns_projects where id = p_id and user_id = tools.approved()
$$;

create or replace function tools.mark_step(p_user uuid, p_id uuid, p_step text, p_on boolean) returns void
language sql security definer set search_path = '' as $$
  update tools.ns_projects set done = case when p_on then done || jsonb_build_object(p_step, true) else done - p_step end
  where id = p_id and user_id = p_user and char_length(p_step) <= 120
$$;
create or replace function public.ns_mark_step(p_id uuid, p_step text, p_on boolean) returns void
language sql security definer set search_path = '' as $$ select tools.mark_step(tools.approved(), p_id, p_step, p_on) $$;

-- ── Khung công cụ trên NetSuite (mã thiết bị, qua máy chủ LeoEdu) ──

create or replace function public.ns_token_projects(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title) order by p.updated_at desc), '[]')
  from tools.ns_projects p where p.user_id = tools.token_user(p_token)
$$;
create or replace function public.ns_token_project(p_token text, p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(p) - 'user_id' from tools.ns_projects p where p.id = p_id and p.user_id = tools.token_user(p_token)
$$;
create or replace function public.ns_token_mark_step(p_token text, p_id uuid, p_step text, p_on boolean) returns void
language sql security definer set search_path = '' as $$ select tools.mark_step(tools.token_user(p_token), p_id, p_step, p_on) $$;
create or replace function public.ns_token_set_prefs(p_token text, p jsonb) returns void
language sql security definer set search_path = '' as $$
  update tools.ns_access set prefs = prefs || p where user_id = tools.token_user(p_token)
$$;

-- Như bản 0011, trả thêm prefs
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
  return jsonb_build_object('ok', true, 'log_on', v_acc.log_on, 'log_docs', v_acc.log_docs, 'prefs', v_acc.prefs);
end $$;

revoke execute on function tools.approved(), tools.mark_step(uuid, uuid, text, boolean) from public;
revoke execute on function public.ns_my_prefs(), public.ns_set_prefs(jsonb), public.ns_projects(), public.ns_project(uuid),
  public.ns_create_project(text, text, jsonb, jsonb), public.ns_save_project(uuid, int, text, text, jsonb, jsonb), public.ns_delete_project(uuid),
  public.ns_mark_step(uuid, text, boolean), public.ns_token_projects(text), public.ns_token_project(text, uuid),
  public.ns_token_mark_step(text, uuid, text, boolean), public.ns_token_set_prefs(text, jsonb) from public, anon, authenticated;
grant execute on function public.ns_my_prefs(), public.ns_set_prefs(jsonb), public.ns_projects(), public.ns_project(uuid),
  public.ns_create_project(text, text, jsonb, jsonb), public.ns_save_project(uuid, int, text, text, jsonb, jsonb), public.ns_delete_project(uuid),
  public.ns_mark_step(uuid, text, boolean) to authenticated;
grant execute on function public.ns_token_projects(text), public.ns_token_project(text, uuid), public.ns_token_mark_step(text, uuid, text, boolean),
  public.ns_token_set_prefs(text, jsonb) to anon, authenticated;

create or replace function public.export_my_data() returns jsonb
language sql stable security definer set search_path = '' as $$
  select tools.export_my_data_base() || jsonb_build_object('netsuite_supporter', jsonb_build_object(
    'access', (select to_jsonb(a) - 'decided_by' from tools.ns_access a where a.user_id = auth.uid()),
    'devices', (select coalesce(jsonb_agg(to_jsonb(d) - 'token_hash'), '[]') from tools.ns_devices d where d.user_id = auth.uid()),
    'history', (select coalesce(jsonb_agg(to_jsonb(h) - 'user_id' order by h.id), '[]') from tools.ns_history h where h.user_id = auth.uid()),
    'snippets', (select coalesce(jsonb_agg(to_jsonb(s) - 'user_id'), '[]') from tools.ns_snippets s where s.user_id = auth.uid()),
    'projects', (select coalesce(jsonb_agg(to_jsonb(p) - 'user_id'), '[]') from tools.ns_projects p where p.user_id = auth.uid())))
$$;
