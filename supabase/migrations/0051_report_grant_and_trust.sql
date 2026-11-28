-- L&F :: 0051 anonymous reporting was revoked, and staff trust was over-revoked
--
-- HIGH-01: 0048 revoked execute on submit_report from public, anon — but
-- /items/[ref] renders "Report a problem with this listing" to signed-out
-- visitors and /safety tells them to use it. Every such report failed with
-- 42501 permission denied. The throttle in the same function also still used
-- one shared 'anon' bucket instead of the caller's address.
--
-- HIGH-03: 0047 revoked claimant_trust from authenticated, but the staff desk
-- calls it as an authenticated user — the trust panel on /staff/disputes has
-- been failing since. It also left 14 privileged RPCs on PostgreSQL's default
-- PUBLIC EXECUTE, relying only on internal role checks.

create or replace function public.submit_report(p_ref text, p_reason text, p_details text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  v_uid uuid := auth.uid();
  v_item public.items;
  v_ip_key text := encode(digest(coalesce(public.request_ip(), 'anon-global'), 'sha256'), 'hex');
begin
  -- one bucket per address, and one per member; a signed-out visitor must not
  -- spend everyone else's allowance
  if not public.rate_limit('report:' || coalesce(v_uid::text, 'ip:' || v_ip_key), 5, interval '1 hour') then
    return jsonb_build_object('ok', false, 'error', 'RATE_LIMITED');
  end if;

  select * into v_item from public.items where upper(ref_code) = upper(p_ref);
  if v_item.id is null then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND'); end if;

  insert into public.abuse_reports (item_id, reporter_id, reporter_email, reason, details)
  values (v_item.id, v_uid, null, p_reason, nullif(btrim(coalesce(p_details, '')), ''));

  insert into public.audit_logs (actor_id, action, resource_type, resource_id, detail, severity)
  values (v_uid, 'listing_reported', 'item', v_item.id,
    jsonb_build_object('reason', p_reason), 'warn');

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.submit_report(text, text, text) from public;
grant execute on function public.submit_report(text, text, text) to anon, authenticated, service_role;

-- the desk calls this as a signed-in member
grant execute on function public.claimant_trust(text) to authenticated, service_role;

-- defence in depth: these are reachable only through their own role checks, but
-- they should not be callable by a stranger at all
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.prosecdef
       and p.proname in ('admin_audit_log','admin_close_report','admin_list_users','admin_metrics',
                         'admin_open_reports','admin_purge_samples','admin_set_role','audit_chain',
                         'my_claim','my_claims','staff_claim_queue','staff_decide_claim',
                         'staff_item_detail','submit_claim')
  loop
    execute format('revoke all on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated, service_role', r.sig);
  end loop;
end $$;

notify pgrst, 'reload schema';
