// biome-ignore-all format: dense test code, one line per check
// PF.2 follow-up: the table «Κατάσταση × Οργανική / ΕΣΣΟ / Όλοι» (model).
import { beforeAll, describe, expect, it } from 'vitest';
import * as H from './support/screens-harness';
import { splitTable } from '../src/renderer/pages/strength/model/splitTable';
import { strengthView } from '../src/core/outs/strengthView';
import type { AppState } from '../src/shared/domain';

let world: H.World;
beforeAll(async () => { H.quietKnownWarnings(); H.installBrowserStubs(); H.freezeClock(); world = await H.makeWorld(); });
const day = (s: AppState, ids: (id: number) => boolean) => strengthView({ ...s, people: s.people.filter((p) => ids(p.id)) }, H.TODAY, 12 * 60);

describe('splitTable', () => {
  it('o + e = all on every row and «Διαθέσιμοι» is last and equals the present counters', () => {
    const s = world.state;
    const guest = (id: number) => id > 8;
    const all = day(s, () => true), o = day(s, (id) => !guest(id)), e = day(s, guest);
    const rows = splitTable(all, o, e);
    expect(rows.length).toBeGreaterThan(1);
    for (const r of rows.filter((x) => !x.total)) { expect(r.o + r.e).toBe(r.all); expect(r.o + r.e + r.all).toBeGreaterThan(0); }
    const last = rows[rows.length - 1];
    expect(last).toMatchObject({ label: 'Διαθέσιμοι', total: true, o: o.present, e: e.present, all: all.present });
    expect(rows.filter((x) => x.total)).toHaveLength(1);
  });
  it('keeps the order of the page: present groups, then prevented, then away; a group only guests have is added', () => {
    const mk = (cats: Record<string, [string, number][]>, present: number) => ({
      present, total: present,
      cats: Object.fromEntries(['present', 'kol', 'away'].map((c) => [c, { groups: (cats[c] || []).map(([key, n]) => ({ key, label: key.toUpperCase(), rows: new Array(n).fill(0) })) }])),
    }) as never;
    const all = mk({ present: [['duty', 2]], away: [['LEAVE', 1]] }, 2);
    const o = mk({ present: [['duty', 2]], away: [['LEAVE', 1]] }, 2);
    const e = mk({ present: [['ey', 1]], away: [['NOS', 1]] }, 1);
    expect(splitTable(all, o, e).map((r) => r.label)).toEqual(['DUTY', 'EY', 'LEAVE', 'NOS', 'Διαθέσιμοι']);
    expect(splitTable(all, o, e)[1]).toMatchObject({ o: 0, e: 1, all: 0 });
  });
});
