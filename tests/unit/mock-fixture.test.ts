import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MOCK_ITEMS, startMock } from '../../scripts/mock-supabase.mjs';

// The mock is the fixture every gate renders against: `scripts/smoke.mjs` and the
// Playwright specs both read the board through it. When 0044 made `search_items()`
// skip demo rows, the mock learned the same rule but the fixture was still
// samples-only, so the board went empty and three smoke checks plus two e2e specs
// failed on main. These tests pin the fixture's shape so that cannot happen
// silently again: the board must have content, and the demo rows must stay off it.

let server: Server;
let base: string;

const search = async (p: Record<string, unknown> = {}) => {
  const res = await fetch(`${base}/rest/v1/rpc/search_items`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ p }),
  });
  expect(res.status).toBe(200);
  return (await res.json()) as { items: { title: string; isSample: boolean; ref: string }[]; total: number };
};

beforeAll(async () => {
  server = await startMock(0);
  const { port } = server.address() as AddressInfo;
  base = `http://127.0.0.1:${port}`;
});

afterAll(() => {
  server.close();
});

describe('the mock board fixture', () => {
  it('carries both genuine listings and demo rows', () => {
    const genuine = MOCK_ITEMS.filter((i) => !i.isSample);
    const demo = MOCK_ITEMS.filter((i) => i.isSample);

    // a fixture with no demo rows cannot prove the filter, and one with no
    // genuine rows renders an empty board
    expect(demo.length).toBeGreaterThan(0);
    expect(genuine.length).toBe(6);
    // the demo rows have to include something a search would otherwise match,
    // or "the sample is hidden" would pass for the wrong reason
    expect(demo.some((i) => /earbuds/i.test(i.title))).toBe(true);
  });

  it('returns every genuine listing on an unfiltered search', async () => {
    const out = await search();
    const genuine = MOCK_ITEMS.filter((i) => !i.isSample && ['available', 'claimed', 'recovered'].includes(i.status));

    expect(out.total).toBe(genuine.length);
    expect(out.items).toHaveLength(genuine.length);
    expect(out.items.some((i) => i.title.startsWith('Black wireless earbuds'))).toBe(true);
  });

  it('never returns a demo row, even when the query matches one', async () => {
    const out = await search({ q: 'earbuds' });
    expect(out.items.every((i) => i.isSample !== true)).toBe(true);
    expect(out.items).toHaveLength(1);
    expect(out.items[0].title).toBe('Black wireless earbuds in a charging case');
  });

  it('never returns a demo row through a zone or category filter', async () => {
    for (const p of [{ zone: 'sports' }, { category: 'electronics' }, { type: 'found' }]) {
      const out = await search(p);
      expect(out.items.every((i) => i.isSample !== true), JSON.stringify(p)).toBe(true);
    }
  });

  it('resolves an item detail from the same fixture', async () => {
    // get_public_item() reads the fixture by reference, not through search().
    // Renaming the fixture once left this handler pointing at a name that no
    // longer existed, and only the smoke gate noticed.
    const detail = async (ref: string) => {
      const res = await fetch(`${base}/rest/v1/rpc/get_public_item`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ p_ref: ref }),
      });
      expect(res.status).toBe(200);
      return (await res.json()) as { item: { ref: string }; photos: unknown[] } | null;
    };

    const found = await detail('LF-2026-0007');
    expect(found?.item.ref).toBe('LF-2026-0007');
    expect(found?.photos).toHaveLength(1);

    // a sensitive listing is on the board but never with a photo
    const sensitive = await detail('LF-2026-0009');
    expect(sensitive?.item.ref).toBe('LF-2026-0009');
    expect(sensitive?.photos).toHaveLength(0);

    expect(await detail('LF-2026-9999')).toBeNull();
  });

  it('counts and pages the visible rows, not the hidden ones', async () => {
    const first = await search({ limit: 2 });
    expect(first.items).toHaveLength(2);
    // total is the board, not the page: a demo row must not inflate it
    expect(first.total).toBe(MOCK_ITEMS.filter((i) => !i.isSample).length);

    const second = await search({ limit: 2, offset: 2 });
    expect(second.items).toHaveLength(2);
    expect(second.items[0].ref).not.toBe(first.items[0].ref);
  });
});
