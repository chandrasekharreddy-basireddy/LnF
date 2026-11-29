/**
 * Runs the Postman collection against a local instance: the mock Supabase, the
 * real Next.js app, and newman in one process. CI cannot reach the deployed site,
 * so this is how the collection is verified before anyone imports it.
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startMock } from './mock-supabase.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 3200;
const COLLECTION = process.argv[2] ?? '/tmp/lnf-local.postman.json';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(url, tries = 40) {
  for (let i = 0; i < tries; i += 1) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return true;
    } catch {}
    await wait(1000);
  }
  return false;
}

const mock = await startMock(54321);
const server = spawn(process.execPath, [path.join(ROOT, 'node_modules/next/dist/bin/next'), 'start', '-p', String(PORT)], {
  cwd: ROOT,
  env: { ...process.env, MOCK_ROLE: 'staff', NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
         NEXT_PUBLIC_SUPABASE_ANON_KEY: 'mock-anon-key', NEXT_PUBLIC_SITE_URL: `http://127.0.0.1:${PORT}`,
         CRON_SECRET: '6df11391a3152490d55cea1d96d62bdcc57ce9264c87ee2a9bb4dda053e0ce50' },
  stdio: 'ignore',
});

const up = await waitFor(`http://127.0.0.1:${PORT}/api/health`);
console.log('app up:', up);

if (up) {
  const newman = (await import('newman')).default;
  await new Promise((resolve) => {
    newman.run({ collection: COLLECTION, reporters: ['cli'], timeoutRequest: 15000 }, (err, summary) => {
      if (err) { console.error('newman error:', err.message); resolve(); return; }
      const s = summary.run.stats;
      console.log(`\nREQUESTS ${s.requests.total}  TESTS ${s.tests.total}  FAILED ${s.assertions.failed + s.tests.failed}`);
      const failures = [];
      summary.run.executions.forEach((e) => {
        if (process.env.DUMP) console.log('DUMP', e.request.method, e.request.url.toString(), '->', e.response ? e.response.code : 'NO RESPONSE', String(e.response ? e.response.stream : '').slice(0, 80));
        (e.assertions ?? []).forEach((a) => { if (a.error) failures.push(`${e.item.name} :: ${a.assertion} :: ${a.error.message}`); });
      });
      if (failures.length) { console.log('\nFAILURES:'); failures.forEach((f) => console.log('  - ' + f)); }
      resolve();
    });
  });
}

server.kill('SIGTERM');
mock.close();
process.exit(0);
