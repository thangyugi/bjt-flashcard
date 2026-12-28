-- ════════════════════════════════════════════════════════════════════
-- 0010 · Công cụ (tools): quyền dùng NetSuite Supporter
-- - Có tài khoản LeoEdu chưa đủ: quản trị viên duyệt từng người, thu hồi được bất cứ lúc nào.
-- - Mỗi trình duyệt đã bật công cụ là một "thiết bị" giữ một mã riêng; DB chỉ lưu bản băm của mã.
-- - Mã được kiểm tra lại ở MỖI lần gọi (ns_check_token) nên thu hồi có hiệu lực ngay.
-- Bảng không mở cho client: chỉ đi qua các hàm public.ns_* bên dưới.
-- Đặt quản trị viên đầu tiên: xem docs/NETSUITE-SUPPORTER.md
-- ════════════════════════════════════════════════════════════════════

create schema if not exists tools;
comment on schema tools is 'Công cụ làm việc: quyền dùng và thiết bị (NetSuite Supporter)';

create table tools.ns_access (
  user_id uuid primary key references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'revoked')),
  note text check (char_length(note) <= 500),
  device_limit int default 2 check (device_limit between 1 and 100),   -- null = không giới hạn
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users (id) on delete set null
);

create table tools.ns_devices (
  user_id uuid not null references tools.ns_access (user_id) on delete cascade,
  device_id uuid not null,                          -- do extension tự tạo
  label text not null default '' check (char_length(label) <= 120),
  token_hash bytea unique,                          -- null = đang tắt
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  primary key (user_id, device_id)
);

-- RLS bật, không có chính sách nào: client không đọc/ghi trực tiếp được
alter table tools.ns_access enable row level security;
alter table tools.ns_devices enable row level security;
revoke all on schema tools from public, anon, authenticated;
grant usage on schema tools to service_role;
grant all on all tables in schema tools to service_role;

create or replace function tools.hash_token(p_token text) returns bytea
language sql immutable set search_path = '' as $$ select sha256(convert_to(p_token, 'UTF8')) $$;

-- ── Người dùng ──

create or replace function public.ns_my_access() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'status', coalesce((select a.status from tools.ns_access a where a.user_id = auth.uid()), 'none'),
    'device_limit', (select a.device_limit from tools.ns_access a where a.user_id = auth.uid()),
    'is_admin', identity.has_role('admin'),
    'devices', (select coalesce(jsonb_agg(jsonb_build_object('id', d.device_id, 'label', d.label, 'created_at', d.created_at,
                  'last_seen_at', d.last_seen_at, 'active', d.token_hash is not null and d.expires_at > now()) order by d.created_at), '[]')
                from tools.ns_devices d where d.user_id = auth.uid())
  )
$$;

-- Gửi yêu cầu. Quản trị viên được duyệt luôn; người đã bị thu hồi không tự xin lại được.
create or replace function public.ns_request_access(p_note text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare v_status text; v_admin boolean := identity.has_role('admin');
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  insert into tools.ns_access as a (user_id, status, note, decided_at, decided_by)
  values (auth.uid(), case when v_admin then 'approved' else 'pending' end, left(nullif(btrim(p_note), ''), 500),
          case when v_admin then now() end, case when v_admin then auth.uid() end)
  on conflict (user_id) do update set
    status = case when v_admin then 'approved' else a.status end,
    note = case when a.status = 'pending' then excluded.note else a.note end
  returning status into v_status;
  return v_status;
end $$;

-- Bật công cụ trên một trình duyệt: trả mã mới (chỉ hiện một lần), mã cũ của thiết bị đó mất hiệu lực
create or replace function public.ns_pair_device(p_device uuid, p_label text default '') returns text
language plpgsql security definer set search_path = '' as $$
declare v_access tools.ns_access; v_token text;
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  -- Khóa dòng quyền để hai lần bật cùng lúc không vượt giới hạn
  select * into v_access from tools.ns_access where user_id = auth.uid() for update;
  if v_access.status is distinct from 'approved' then raise exception 'ns_not_approved' using errcode = '42501'; end if;
  if v_access.device_limit is not null
     and not exists (select 1 from tools.ns_devices where user_id = auth.uid() and device_id = p_device)
     and (select count(*) from tools.ns_devices where user_id = auth.uid()) >= v_access.device_limit
  then raise exception 'ns_device_limit' using errcode = '42501'; end if;

  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into tools.ns_devices (user_id, device_id, label, token_hash, expires_at)
  values (auth.uid(), p_device, left(coalesce(p_label, ''), 120), tools.hash_token(v_token), now() + interval '30 days')
  on conflict (user_id, device_id) do update set
    label = excluded.label, token_hash = excluded.token_hash, expires_at = excluded.expires_at, last_seen_at = now();
  return v_token;
end $$;

create or replace function public.ns_remove_device(p_device uuid) returns void
language sql security definer set search_path = '' as $$
  delete from tools.ns_devices where user_id = auth.uid() and device_id = p_device
$$;

-- ── Máy chủ LeoEdu gọi thay extension (bằng mã thiết bị, không có phiên đăng nhập) ──

create or replace function public.ns_check_token(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_dev tools.ns_devices; v_status text;
begin
  select * into v_dev from tools.ns_devices where token_hash = tools.hash_token(p_token);
  if v_dev.user_id is null or v_dev.expires_at <= now() then return jsonb_build_object('ok', false, 'reason', 'expired'); end if;
  select status into v_status from tools.ns_access where user_id = v_dev.user_id;
  if v_status is distinct from 'approved' then return jsonb_build_object('ok', false, 'reason', 'revoked'); end if;
  if v_dev.last_seen_at < now() - interval '5 minutes' then
    update tools.ns_devices set last_seen_at = now() where user_id = v_dev.user_id and device_id = v_dev.device_id;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Tắt công cụ: hủy mã, giữ thiết bị trong danh sách
create or replace function public.ns_sign_out(p_token text) returns void
language sql security definer set search_path = '' as $$
  update tools.ns_devices set token_hash = null, expires_at = null where token_hash = tools.hash_token(p_token)
$$;

-- ── Quản trị viên ──

create or replace function public.ns_admin_list() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not identity.has_role('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', a.user_id, 'email', u.email, 'name', p.display_name, 'status', a.status, 'note', a.note,
      'device_limit', a.device_limit, 'requested_at', a.requested_at, 'decided_at', a.decided_at,
      'devices', (select count(*) from tools.ns_devices d where d.user_id = a.user_id),
      'last_seen_at', (select max(d.last_seen_at) from tools.ns_devices d where d.user_id = a.user_id)
    ) order by (a.status = 'pending') desc, a.requested_at desc), '[]')
    from tools.ns_access a join auth.users u on u.id = a.user_id left join identity.profiles p on p.user_id = a.user_id);
end $$;

-- Duyệt / thu hồi / đổi giới hạn. p_device_limit = null: không giới hạn. 
-- Thu hồi: mã thiết bị giữ lại để ns_check_token báo đúng lý do "revoked"; cho phép lại thì hủy hết mã cũ, phải bật lại.
create or replace function public.ns_admin_set(p_user uuid, p_status text, p_device_limit int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not identity.has_role('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status is null or p_status not in ('approved', 'revoked') then raise exception 'invalid status' using errcode = '22023'; end if;
  if p_status = 'approved' then
    update tools.ns_devices d set token_hash = null, expires_at = null
    from tools.ns_access a where a.user_id = p_user and a.status <> 'approved' and d.user_id = a.user_id;
  end if;
  update tools.ns_access set status = p_status, device_limit = p_device_limit, decided_at = now(), decided_by = auth.uid()
  where user_id = p_user;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
end $$;

revoke execute on function tools.hash_token(text) from public;
revoke execute on function public.ns_my_access(), public.ns_request_access(text), public.ns_pair_device(uuid, text), public.ns_remove_device(uuid),
  public.ns_check_token(text), public.ns_sign_out(text), public.ns_admin_list(), public.ns_admin_set(uuid, text, int) from public, anon, authenticated;
grant execute on function public.ns_my_access(), public.ns_request_access(text), public.ns_pair_device(uuid, text), public.ns_remove_device(uuid),
  public.ns_admin_list(), public.ns_admin_set(uuid, text, int) to authenticated;
grant execute on function public.ns_check_token(text), public.ns_sign_out(text) to anon, authenticated;

-- ── Xuất dữ liệu cá nhân: bọc hàm cũ, thêm phần công cụ (không gồm bản băm của mã) ──
alter function public.export_my_data() rename to export_my_data_base;
alter function public.export_my_data_base() set schema tools;
create or replace function public.export_my_data() returns jsonb
language sql stable security definer set search_path = '' as $$
  select tools.export_my_data_base() || jsonb_build_object('netsuite_supporter', jsonb_build_object(
    'access', (select to_jsonb(a) - 'decided_by' from tools.ns_access a where a.user_id = auth.uid()),
    'devices', (select coalesce(jsonb_agg(to_jsonb(d) - 'token_hash'), '[]') from tools.ns_devices d where d.user_id = auth.uid())))
$$;
revoke execute on function tools.export_my_data_base() from public, anon, authenticated;
revoke execute on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;
