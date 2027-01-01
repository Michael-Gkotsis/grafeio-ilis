// The θάλαμοι with more desks, a man who moves to another office, and a package of changes that carries the κατόψεις.
import fs from 'fs';
import os from 'os';
import path from 'path';
import initSqlJs from 'sql.js';
import { afterEach, describe, expect, it } from 'vitest';
import { commandMask, proposeTo, setDeskOrg } from '../src/main/app/deskGuard';
import { Store } from '../src/main/db';
import { sendPackage } from '../src/main/features/org/sendPack';
import { takePackAsync } from '../src/main/features/org/packs';
import { applyChangesFile } from '../src/main/shared/db/applyChanges';
import { peekJournal } from '../src/main/shared/db/journalPeek';
import { loadState } from '../src/main/shared/db/loadState';
import { SCHEMA_VERSION } from '../src/main/shared/db/schema';
import type { OrgFile } from '../src/core/org';
import { cardOf } from '../src/core/people/officeCard';
import { roomIndex } from '../src/core/rooms/roomIndex';
import { coverageOf } from '../src/core/rooms/coverage';
import type { AppState } from '../src/core/model/state';
import type { Command } from '../src/shared/commands';
import { WASM, makeWorld, rowsOf, settle, type Pc } from './support/desk-sync-world';
import { roomPlan, run, step, whoOn, world } from './support/room-world';

afterEach(() => setDeskOrg(null as never));

const act = (pc: Pc, c: Command) => pc.store.commit(run(pc.store.state, c).state);
const at = (plan: string, i = 0) => ({ plan, item: 'b1', slot: i });

describe('two desks of one office', () => {
  it('the desk with the soldiers gives a bed and the others see it; another desk is refused and can propose it', async () => {
    const w = await makeWorld();
    act(w.d2, { t: 'saveRoomPlan', plan: roomPlan('a', 1, 2, 0) });
    act(w.d2, { t: 'saveRoomPlan', plan: roomPlan('b', 2, 2, 0) });
    act(w.d2, { t: 'giveBed', who: 'p:1', ...at('a') });
    await settle(w);
    for (const pc of w.all) expect(whoOn(pc.store.state, 'a', 'b1')).toEqual(['p:1']);

    const cmd: Command = { t: 'giveBed', who: 'p:2', ...at('b') };
    const prev = w.d3.store.state;
    const next = run(prev, cmd).state;
    setDeskOrg(w.d3.org);
    const got = commandMask(prev, next);
    expect(got).toMatchObject({ ok: false, error: 'Αυτό το αλλάζει το 2ο Γραφείο.' });
    expect(proposeTo(prev, next, cmd)).toEqual({ id: 'd2', name: '2ο Γραφείο' });
  });

  it('two κατόψεις changed on two PCs before the exchange both stay: one journal row for each', async () => {
    const w = await makeWorld();
    act(w.d2, { t: 'saveRoomPlan', plan: roomPlan('a', 1, 2, 0) });
    await settle(w);
    const from = (await rowsOf(w.d2)).length;
    act(w.d2, { t: 'giveBed', who: 'p:1', ...at('a') });
    // made while the soldiers were still on the main desk: the rows are per κάτοψη, so neither change covers the other
    act(w.main, { t: 'saveRoomPlan', plan: roomPlan('b', 2, 1, 0) });
    const keys = (await rowsOf(w.d2)).slice(from).flatMap((r) => (r.key.startsWith('roomPlans') ? [r.key] : []));
    expect(keys).toEqual(['roomPlans|a']);
    await settle(w);
    expect(w.main.store.state.roomPlans!.map((p) => p.id).sort()).toEqual(['a', 'b']);
    expect(whoOn(w.main.store.state, 'a', 'b1')).toEqual(['p:1']);
  });
});

describe('a man who moves to another office', () => {
  it('frees his bed in the old one and has none in the new one until he gets it', () => {
    let old = world([1, 1], { roomPlans: [roomPlan('a', 1, 2, 0)] });
    old = step(old, { t: 'giveBed', who: 'p:1', ...at('a') });
    const card = cardOf(old.people[0] as never);
    old = step(old, { t: 'leaveStrength', pids: [1], on: '2027-01-01', at: '00:00', why: 'ΜΕΤΑΘΕΣΗ' });
    expect(roomIndex(old).bedOf.get('p:1')).toBeUndefined();
    expect(coverageOf(old).total.all.taken).toBe(0);

    let fresh = world([], { roomPlans: [roomPlan('z', 3, 2, 0)] });
    fresh = step(fresh, { t: 'arriveFrom', person: card, on: '2027-01-01', fromName: '1ος Λόχος' });
    const id = fresh.people[0].id;
    fresh = step(fresh, { t: 'moveRoom', pids: [id], room: 3 });
    const row = coverageOf(fresh).rows.find((r) => r.room === 3)!;
    expect(row).toMatchObject({ taken: 0, noBed: 1 });
  });
});

describe('a package up', () => {
  const company = { id: 'co-1', level: 'company' as const, name: '1ος Λόχος' };
  const unit = { id: 'un-1', level: 'unit' as const, name: 'Μονάδα' };
  const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gil-rooms-'));

  it('carries the κατόψεις whole and then their changes', async () => {
    const dir = tmp();
    const st = new Store(dir, WASM);
    await st.open();
    st.setJournal({ office: company.id, desk: 'main' });
    st.commit(world([1, 1], { roomPlans: [roomPlan('a', 1, 2, 0)] }));
    const [data, out] = [tmp(), tmp()];
    let orgC: OrgFile = { self: company, parent: unit, children: [], remindDays: 1 };
    let orgU: OrgFile = { self: unit, children: [company], remindDays: 1 };
    const env = { dataDir: data, schema: SCHEMA_VERSION, validate: (f: string) => st.validate(f) };
    const apply = (job: { live: string; rows: never[] }) => applyChangesFile(WASM, job.live, job.rows);
    const SQL = await initSqlJs({ locateFile: () => WASM });
    const copy = (): AppState => {
      const db = new SQL.Database(fs.readFileSync(path.join(data, 'orgs', company.id, 'ilh.db')));
      try {
        return loadState(db);
      } finally {
        db.close();
      }
    };
    const send = async (when: string) => {
      st.flush();
      const file = path.join(dir, 'ilh.db');
      const peek = await peekJournal(WASM, file, orgC.acked);
      const size = fs.statSync(file).size;
      const r = sendPackage(out, orgC, when, { schema: SCHEMA_VERSION, appVersion: 't' }, peek, size, () =>
        fs.readFileSync(file),
      );
      if (!r.ok) throw new Error(r.error);
      orgC = r.org;
      const took = await takePackAsync(env, orgU, fs.readFileSync(r.file), path.basename(r.file), apply as never);
      if (!took.ok) throw new Error(took.error);
      orgU = took.org;
      return r.kind;
    };
    expect(await send('2027-01-01T10:00:00')).toBe('full');
    expect(copy().roomPlans).toEqual(st.state.roomPlans);
    orgC = { ...orgC, acked: orgU.children[0].seq };
    st.commit(step(st.state, { t: 'giveBed', who: 'p:1', ...at('a') }));
    st.commit(step(st.state, { t: 'saveRoomPlan', plan: roomPlan('b', 2, 1, 1) }));
    expect(await send('2027-01-02T10:00:00')).toBe('changes');
    expect(copy().roomPlans).toEqual(st.state.roomPlans);
  });
});
