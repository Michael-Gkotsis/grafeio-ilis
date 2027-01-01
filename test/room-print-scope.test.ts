// A paper of the θάλαμοι while another office is on the screen: it reads that office's copy, never this office's data.
import { describe, expect, it, vi } from 'vitest';
import type { OrgFile } from '../src/core/org';
import type { RoomPaper } from '../src/core/rooms/paper';
import { registerRoomPrintIpc } from '../src/main/features/roomPrint/ipc';
import { roomsScope } from '../src/main/features/org/roomsScope';
import { DAY, SELF, office, officeState } from './support/room-offices';

const h = vi.hoisted(() => ({
  handlers: new Map<string, (e: unknown, ...a: unknown[]) => Promise<unknown>>(),
  made: [] as { state: unknown; arg: { rooms: RoomPaper; table?: { rows: unknown[][] } } }[],
  audit: [] as unknown[],
  copies: new Map<string, unknown>(),
  own: null as unknown,
  org: null as unknown,
}));

vi.mock('../src/main/ipc/handle', () => ({ handle: (m: string, f: never) => h.handlers.set(m, f) }));
vi.mock('../src/main/app/paths', () => ({ DATA: '/nowhere' }));
vi.mock('../src/main/app/meta', () => ({ readMeta: () => ({}) }));
vi.mock('../src/main/app/state', () => ({
  store: {
    get state() {
      return h.own;
    },
    addAudit: (a: unknown) => h.audit.push(a),
  },
}));
vi.mock('../src/main/shared/worker', () => ({ off: (_n: string, _a: unknown, run: () => unknown) => run() }));
vi.mock('../src/main/shared/db/mirror', () => ({
  loadMirror: (_d: string, _w: string, id: string) => h.copies.get(id) ?? null,
}));
vi.mock('../src/main/features/org/orgDisk', () => ({ loadOrg: () => h.org }));
vi.mock('../src/main/features/org', async () => await import('../src/main/features/org/roomsScope'));
vi.mock('../src/main/features/exports', () => ({
  made: async (_k: string, _d: string, state: unknown, _s: unknown, arg: never) => {
    h.made.push({ state, arg });
    return { name: 'ΘΑΛΑΜΟΙ 01-01-2027.xlsx', data: Buffer.alloc(0), warnings: [] };
  },
}));
vi.mock('../src/main/features/print', () => ({ previewOf: async () => ({ ok: true }) }));
vi.mock('../src/main/features/card', () => ({ paperOut: async (b: { name: string }) => '/out/' + b.name }));
vi.mock('../src/main/features/commands', () => ({ fail: (e: Error) => ({ ok: false, error: e.message }) }));
vi.mock('../src/main/files', () => ({ LockedError: class extends Error {} }));
vi.mock('../src/main/shared/images/png', () => ({ isPngPicture: () => true }));

const last = { at: '2027-01-01T08:00', file: 'a.gil' };
const ORG: OrgFile = {
  self: office(SELF, 'Μονάδα'),
  children: [{ ...office('a', '1ος Λόχος'), last }, office('e', 'Κενός')],
  below: [{ ...office('c', '1η Διμοιρία'), up: 'a', via: 'a', last }],
  remindDays: 1,
};
const own = officeState(0);
const copyA = officeState(1);
h.org = ORG;
h.own = own;
h.copies.set('a', copyA);
h.copies.set('c', officeState(2));
registerRoomPrintIpc();

const job: RoomPaper = { what: 'plan', rooms: ['r1'], day: DAY };
const out = (p: RoomPaper) =>
  h.handlers.get('roomExport')!(null, p, 'xlsx') as Promise<{ ok: boolean; error?: string }>;

describe('whose data the paper reads', () => {
  it('one office below: its copy, its name in the file, no history line here', async () => {
    const got = (await out({ ...job, scope: 'a' })) as { ok: boolean; file: string };
    expect(h.made.at(-1)!.state).toBe(copyA);
    expect(got.file).toContain('1ος ΛΟΧΟΣ');
    expect(h.audit).toEqual([]);
  });
  it('this office: its own data and a history line, as before', async () => {
    const got = (await out(job)) as unknown as { file: string };
    expect(h.made.at(-1)!.state).toBe(own);
    expect(got.file).toBe('/out/ΘΑΛΑΜΟΙ 01-01-2027.xlsx');
    expect(h.audit).toHaveLength(1);
  });
  it('refuses an office that is not there and an office with no copy', async () => {
    for (const [scope, error] of [
      ['zzz', 'Άγνωστο γραφείο.'],
      ['sub:c', 'Άγνωστο γραφείο.'],
      ['e', 'Δεν υπάρχει αντίγραφο αυτού του γραφείου.'],
    ])
      expect(await out({ ...job, scope })).toEqual({ ok: false, error });
  });
  it('a total: only the coverage, with a row for each office', async () => {
    expect(await out({ ...job, scope: 'ALL' })).toMatchObject({ ok: false });
    await out({ ...job, what: 'cover', rooms: [], scope: 'ALL' });
    const names = h.made.at(-1)!.arg.table!.rows.map((r) => String(r[0]));
    expect(names).toEqual(expect.arrayContaining(['ΜΟΝΑΔΑ', '1ος ΛΟΧΟΣ', '   1η ΔΙΜΟΙΡΙΑ']));
    const sub = await roomsScope('sub:a', DAY);
    expect(sub.office).toBe('1ος Λόχος');
    expect(sub.table!.rows.map((r) => String(r[0]))).not.toContain('ΜΟΝΑΔΑ');
  });
});
