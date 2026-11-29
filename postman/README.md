# Postman tests

34 requests in seven folders, covering the app's own routes and the Supabase RPCs behind every
page — including what an anonymous caller may and may not do.

## Run it

1. Import `lnf.postman_collection.json` and `lnf.postman_environment.production.json`
2. Top-right dropdown → **L&F — production**
3. Collection → **⋯ → Run collection** → untick *Stop run if an error occurs* → **Start run**

Expected: **34 requests · 34 tests · 0 failed**.

From a terminal:

```bash
npx newman run postman/lnf.postman_collection.json \
  -e postman/lnf.postman_environment.production.json
```

## What each folder proves

| Folder | Proves |
| --- | --- |
| 1 · Health and configuration | the deployment is configured, its database is reachable, and it answers inside three seconds |
| 2 · Cron endpoints | a missing or wrong `CRON_SECRET` fails closed (401); the real one is never rejected |
| 3 · Public reads | search and stats answer a signed-out visitor, filters apply, samples stay hidden, and **no private column appears in the payload** |
| 4 · Item detail | a real reference returns an item with no answer and no contact; a missing one returns null; the page renders; unknown routes 404 |
| 5 · Authorisation boundaries | a stranger cannot read `items`, erase a user, bulk import, decide a claim, read metrics, or read push endpoints |
| 6 · Anonymous hand-in | the accountless flow works, lands in moderation, and refuses an empty question or a one-letter title |
| 7 · Static assets | robots, sitemap, manifest, offline sheet and service worker are served |

The negative tests carry the weight. A collection that only checks `200 OK` tells you the server is
awake; it does not tell you a stranger cannot erase a user.

## Environment variables

| Key | Where it comes from |
| --- | --- |
| `baseUrl` | the deployment |
| `supabaseUrl` | Supabase → Settings → API → Project URL |
| `anonKey` | the **publishable** key. Public by design — it ships in the site's JavaScript |
| `cronSecret` | Vercel → Settings → Environment Variables |
| `itemRef` | a reference that exists on the board; the search request also captures one automatically |

Nothing here needs the service-role key, and it must never be added.

## Verifying the collection itself

`scripts/postman-local.mjs` runs the whole collection against the local mock and the real Next.js
app in one process — 34 requests, 34 tests, 0 failed — so a broken assertion is caught here rather
than on someone's screen.
