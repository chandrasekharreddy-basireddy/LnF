-- L&F :: 0056 photos may only be written by the server
--
-- 0004 granted authenticated INSERT on storage.objects for item-photos, so a
-- client could upload straight to the bucket and skip the server-side re-encode
-- that strips EXIF. The privacy notice promises location data and camera model
-- are removed; a direct upload kept them, including GPS.
--
-- The upload now goes through the service role in src/lib/photos.ts, which
-- re-encodes with sharp before writing. With the policy gone, a client that
-- tries the old path gets a permission error instead of a silent metadata leak.

drop policy if exists "item photos: upload to own folder" on storage.objects;
drop policy if exists "item photos: owner can remove" on storage.objects;

-- staff still read through signed URLs minted server-side
do $$
begin
  if not exists (
    select 1 from pg_policies
     where schemaname = 'storage' and tablename = 'objects'
       and policyname = 'item photos: staff can read'
  ) then
    raise exception 'the staff read policy on item-photos disappeared';
  end if;
end $$;
