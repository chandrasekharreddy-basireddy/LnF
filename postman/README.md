# Postman tests

## Just want to run it? One file.

Import **`lnf-postman-ready.json`** into Postman and press **Run**. The base URL, Supabase URL
and publishable key are already set for the deployed site; there is no environment to select and
no command to type. Only `cronSecret` is blank — paste it into the collection's Variables tab if
you want group 2 to pass completely.

---

# Postman tests (development set)

A contract suite for the API the app actually calls: its own routes, and the Supabase RPCs behind
every page. 15 requests in five groups.

## Run it

```bash
# against the local mock used by CI
npx newman run postman/lnf.postman_collection.json -e postman/lnf.postman_environment.json

# against production (read-only groups; the write groups create probe rows)
npx newman run postman/lnf.postman_collection.json \
  -e postman/lnf.postman_environment.production.json
```

Or import both JSON files into Postman and pick an environment.

## What it proves

| Group | Proves |
| --- | --- |
| 1 · Health | the deployment is configured and its database is reachable — the exact check whose absence made a broken site look like an empty board |
| 2 · Cron | a missing `CRON_SECRET` fails closed (401), a wrong bearer fails, the real one runs |
| 3 · Public reads | search and stats answer a signed-out visitor, and **no private column appears in the payload** — that assertion greps the live response for `answer_hash`, `contact_email`, `finder_email`, `bin_code` |
| 4 · Authorisation | a stranger cannot read `items` directly, cannot erase a user, cannot bulk import, cannot read push endpoints |
| 5 · Anonymous hand-in | the finder's accountless flow works and is throttled |

The important tests are the negative ones. A collection that only checks `200 OK` tells you the
server is awake; it does not tell you a stranger cannot delete a user.

## Environment variables

| Key | Where it comes from |
| --- | --- |
| `baseUrl` | the deployment, e.g. `https://landf.vercel.app` |
| `supabaseUrl` | Supabase → Settings → API → Project URL |
| `anonKey` | the **publishable** key. Safe in a browser; do not put the service-role key here |
| `cronSecret` | only needed for group 2; leave empty to skip those four requests |

The production environment ships with the publishable key already set, because it is public by
design. Nothing in this collection needs the service-role key, and it must never be added.

## Note on group 5

`create_found_item_anonymous` allows five calls an hour per address. Running the collection twice in
an hour will start returning `RATE_LIMITED` — which the assertions accept, because a throttle that
works is a passing test.
