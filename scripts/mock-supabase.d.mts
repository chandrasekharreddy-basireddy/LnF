import type { Server } from 'node:http';

/** One row of the mock's item fixture, in the shape `search_items()` returns. */
export interface MockItem {
  id: string;
  ref: string;
  type: 'found' | 'lost';
  status: string;
  category: string;
  title: string;
  description: string;
  zoneLabel: string;
  zoneCode: string;
  spot: string;
  eventDate: string;
  custodyLabel: string | null;
  verificationQuestion: string | null;
  sensitiveHiddenPhoto: boolean;
  isSample: boolean;
  createdAt: string;
  coverPath: string | null;
}

/** The fixture the mock answers `search_items()` from. */
export const MOCK_ITEMS: MockItem[];

/** Start the stand-in PostgREST/Auth server. Port 0 asks the OS for a free one. */
export function startMock(port?: number): Promise<Server>;
