-- L&F :: 0055 the quarantine stub, back to its minimal shape
--
-- 0054 restored the projection but kept 0022's stub, which also returned the
-- item's type and a sensitiveHiddenPhoto flag. The CI assertion pins the stub to
-- {ref, status} — the page supplies the rest itself — and a quarantined row is
-- an identity document, so the smaller answer is the better one.
--
-- 0052 and 0053 rebuilt get_public_item() from scratch and replaced
--   public.to_public_item(v_item, v_zone, v_zone_code)
-- with raw
--   to_jsonb(v_item) - 'reporter_id' - 'published_at' - 'is_sample'
-- and changed the photo keys from {path, alt, width, height} to
-- {storage_path, position}. Four consequences, all live:
--
--   1. /items/[ref] returns 500: generateMetadata() calls
--      data.item.description.slice(0, 155) and the projection's camelCase field
--      names no longer exist.
--   2. The verification question disappears, so the claim panel never renders.
--   3. contact_email and finder_email are in the row and were NOT subtracted —
--      a private contact address was served to anonymous visitors.
--   4. No photo ever renders, because the page reads path/alt/width/height.
--
-- This restores the helper and the photo shape, and keeps the one thing 0053
-- was actually for: a reporter (and the desk) may read their own listing while
-- it waits for review.

create or replace function public.get_public_item(p_ref text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  v_item public.items;
  v_zone text;
  v_zone_code text;
begin
  select * into v_item
    from public.items
   where upper(ref_code) = upper(p_ref)
     and (
       status in ('available', 'claimed', 'recovered', 'quarantined')
       -- the reporter and the desk may open it before approval
       or (status = 'pending_moderation'
           and (reporter_id = auth.uid() or public.is_staff()))
     );
  if v_item.id is null then return null; end if;

  -- A quarantined listing is an identity document. It gets a reference and
  -- nothing else: no title, no description, no custody label, no photos.
  if v_item.status = 'quarantined' then
    return jsonb_build_object(
      'item', jsonb_build_object('ref', v_item.ref_code, 'status', v_item.status),
      'photos', '[]'::jsonb
    );
  end if;

  select z.name, z.code into v_zone, v_zone_code
    from public.campus_zones z where z.id = v_item.zone_id;

  return jsonb_build_object(
    'item', public.to_public_item(v_item, v_zone, v_zone_code),
    'photos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'path', im.storage_path, 'alt', im.alt_text,
        'width', im.width, 'height', im.height
      ) order by im.position)
      from public.item_images im
      where im.item_id = v_item.id and v_item.sensitive_hidden_photo = false
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.get_public_item(text) from public;
grant execute on function public.get_public_item(text) to anon, authenticated, service_role;

-- and a guard so this cannot be undone quietly again: the projection must be
-- the helper, never a raw row
do $$
begin
  if not exists (
    select 1 from pg_proc
     where proname = 'get_public_item'
       and prosrc like '%public.to_public_item(%'
  ) then
    raise exception 'get_public_item no longer projects through to_public_item()';
  end if;
end $$;

notify pgrst, 'reload schema';
