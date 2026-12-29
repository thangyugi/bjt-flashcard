-- NetSuite Supporter: thêm các thao tác xem script, chuyển 2.1 và tính năng nâng cao vào lịch sử.
-- Như bản 20261229000001, chỉ thêm tên thao tác. Code không được lưu ở đây.
alter table tools.ns_history drop constraint ns_history_action_check, add constraint ns_history_action_check check (action in ('scan', 'copy_fields', 'open_xml', 'deployments', 'analyze', 'generate', 'order', 'go', 'crawl', 'copy_json', 'export_csv',
    'scripts', 'view_script', 'convert', 'advanced'));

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
  where x.e ->> 'action' in ('scan', 'copy_fields', 'open_xml', 'deployments', 'analyze', 'generate', 'order', 'go', 'crawl', 'copy_json', 'export_csv',
    'scripts', 'view_script', 'convert', 'advanced')
  order by x.ord;
  get diagnostics v_count = row_count;
  delete from tools.ns_history where user_id = v_user and at < now() - interval '180 days';
  return v_count;
end $$;
