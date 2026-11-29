-- L&F :: 0053 a reporter can open their own listing while it waits for review
--
-- get_public_item() only returns available, claimed, recovered and quarantined.
-- A listing in pending_moderation is therefore a 404 to the person who just
-- posted it — including from the "View" link on /account, where they can see the
-- row but not open it.
--
-- The reporter and staff may read it; nobody else can, and the quarantine rules
-- are untouched.
--
-- auth.uid() is called inside the predicate rather than captured in DECLARE:
-- capturing it read the JWT claim before the statement that needed it and the
-- function answered null to the reporter who had just posted the listing.

create or replace function public.get_public_item(p_ref text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  v_item public.items;
  v_photos jsonb;
begin
  select * into v_item
    from public.items
   where upper(ref_code) = upper(p_ref)
     and (
       status in ('available', 'claimed', 'recovered', 'quarantined')
       -- the person who reported it, and the desk, may see it before approval
       or (status = 'pending_moderation'
           and (reporter_id = auth.uid() or public.is_staff()))
     );
  if v_item.id is null then return null; end if;

  -- a quarantined listing answers with a stub: reference and status only
  if v_item.status = 'quarantined' then
    return jsonb_build_object(
      'item', jsonb_build_object('ref', v_item.ref_code, 'status', v_item.status),
      'photos', '[]'::jsonb);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'storage_path', im.storage_path,
           'position', im.position
         ) order by im.position), '[]'::jsonb)
    into v_photos
    from public.item_images im
   where im.item_id = v_item.id
     and v_item.sensitive_hidden_photo = false;

  return jsonb_build_object(
    'item', to_jsonb(v_item) - 'reporter_id' - 'published_at' - 'is_sample'
            || jsonb_build_object('ref', v_item.ref_code),
    'photos', v_photos);
end;
$$;

revoke all on function public.get_public_item(text) from public;
grant execute on function public.get_public_item(text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';
