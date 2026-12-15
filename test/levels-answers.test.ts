// L2.7: answers go down. The shape of an answer, `takeAnswer` in every case, and a real round trip through a shared folder:
// company full package -> unit poll takes it and writes an answer -> company poll reads it (`acked` set, journal pruned) ->
// changes packages -> a hole asks for a full package -> both copies equal again.
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { Store } from '../src/main/db';
import { SCHEMA_VERSION } from '../src/main/shared/db/schema';
import { loadState } from '../src/main/shared/db/loadState';
import { applyChangesFile } from '../src/main/shared/db/applyChanges';
import { peekJournal } from '../src/main/shared/db/journalPeek';
import { readPack } from '../src/main/features/org/packs';
import { sendPackage } from '../src/main/features/org/sendPack';
import { packFilesIn, pollFolderAsync, takeFilesAsync } from '../src/main/features/org/service';
import {
  answerFilesIn,
  makeAnswer,
  readAnswerBytes,
  takeAnswerBytes,
  writeAnswer,
  type AnswerEnv,
} from '../src/main/features/org/receipts';
import { READ_DIR } from '../src/main/features/org/names';
import { answerOf, readAnswer, takeAnswer, type Answer, type Office, type OrgFile, type Seq } from '../src/core/org';
import type { AppState } from '../src/shared/domain';
import { fakePeople } from './fixtures';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gil-ans-'));
const S = (base: string, n: number): Seq => ({ base, n });
const company = { id: 'co-1', level: 'company' as const, name: '1ος Λόχος' };
const unit = { id: 'un-1', level: 'unit' as const, name: 'Μονάδα' };

const meta = (from: Office = unit, to: Office = company) => ({
  v: 1 as const,
  kind: 'answer' as const,
  from,
  to,
  at: '2026-12-15T10:00:00',
  appVersion: 't',
});
const ans = (seq: Seq | null, needFull = false, from: Office = unit, to: Office = company): Answer => ({
  meta: meta(from, to),
  seq,
  needFull,
});

describe('the shape of an answer', () => {
  it('writes and reads back; a bad shape is null and never throws', () => {
    const a = ans(S('b', 4));
    expect(readAnswerBytes(makeAnswer(a))).toEqual(a);
    expect(readAnswerBytes(makeAnswer(ans(null, true)))).toEqual(ans(null, true));
    expect(readAnswer(null)).toBeNull();
    expect(readAnswer({ meta: { ...meta(), v: 2 }, seq: null, needFull: false })).toBeNull();
    expect(readAnswer({ meta: { ...meta(), kind: 'changes' }, seq: null, needFull: false })).toBeNull();
    expect(readAnswer({ meta: { ...meta(), at: '' }, seq: null, needFull: false })).toBeNull();
    expect(readAnswerBytes(Buffer.from('junk'))).toBeNull();
  });
  it('keeps only well-formed fields', () => {
    const r = readAnswer({ meta: meta(), seq: { base: 'b', n: -1 }, needFull: 'yes', extra: 1 });
    expect(r).toEqual({ meta: meta(), seq: null, needFull: false });
  });
  it('answerOf: none for a child that sent no position', () => {
    expect(answerOf({ ...company })).toBeNull();
    expect(answerOf({ ...company, seq: S('b', 3) })).toEqual({ seq: S('b', 3), needFull: false });
    expect(answerOf({ ...company, needFull: true })).toEqual({ seq: null, needFull: true });
  });
});

describe('takeAnswer', () => {
  const org: OrgFile = { self: company, parent: unit, children: [], remindDays: 1 };
  const head = { base: 'b', next: 11 };
  it('only from the parent and for this office', () => {
    const other = { id: 'x', level: 'unit' as const, name: 'Άλλη' };
    expect(takeAnswer(org, head, ans(S('b', 5), false, other)).ok).toBe(false);
    expect(takeAnswer(org, head, ans(S('b', 5), false, unit, other)).ok).toBe(false);
    expect(takeAnswer({ ...org, parent: undefined }, head, ans(S('b', 5))).ok).toBe(false);
  });
  it('a position sets acked and says the number to prune to', () => {
    const r = takeAnswer(org, head, ans(S('b', 5)));
    expect(r).toMatchObject({
      ok: true,
      status: 'new',
      acked: 5,
      text: 'Η «Μονάδα» πήρε τα στοιχεία σου ως την αλλαγή 5.',
    });
    if (r.ok) expect(r.org.acked).toEqual(S('b', 5));
  });
  it('another series, a number past the journal, and a late answer change nothing', () => {
    const had = { ...org, acked: S('b', 7) };
    for (const a of [ans(S('z', 5)), ans(S('b', 11)), ans(S('b', 6)), ans(S('b', 7)), ans(null)]) {
      const r = takeAnswer(had, head, a);
      expect(r).toMatchObject({ ok: true, status: 'old', text: 'Η απάντηση είναι παλιά: δεν άλλαξε κάτι.' });
      if (r.ok) expect(r.org).toBe(had);
    }
    expect(takeAnswer(had, head, ans(S('b', 10)))).toMatchObject({ status: 'new', acked: 10 });
  });
  it('a number of the same base replaces an acked of another base', () => {
    expect(takeAnswer({ ...org, acked: S('old', 99) }, head, ans(S('b', 2)))).toMatchObject({
      status: 'new',
      acked: 2,
    });
  });
  it('needFull removes acked', () => {
    const r = takeAnswer({ ...org, acked: S('b', 7) }, head, ans(null, true));
    expect(r).toMatchObject({
      ok: true,
      status: 'new',
      text: 'Η «Μονάδα» ζήτησε πλήρες πακέτο: θα φύγει με την επόμενη αποστολή.',
    });
    if (r.ok) {
      expect(r.org.acked).toBeUndefined();
      expect(r.acked).toBeUndefined();
    }
  });
});

// ---- a real round trip -------------------------------------------------------------------------------------------
let SQL: SqlJsStatic;
beforeAll(async () => {
  SQL = await initSqlJs({ locateFile: () => WASM });
});
const stateOf = (file: string): AppState => {
  const db = new SQL.Database(fs.readFileSync(file));
  try {
    return loadState(db);
  } finally {
    db.close();
  }
};
const apply = (job: { live: string; rows: never[] }) => applyChangesFile(WASM, job.live, job.rows);
const person = (id: number) => ({ ...fakePeople(id)[id - 1], id });
const edit = (st: Store, ids: number[], day: string) =>
  st.commit({
    ...st.state,
    people: [...st.state.people, ...ids.map(person)],
    guards: { ...st.state.guards, [day]: { a: ids[0] } },
  });

async function setup() {
  const dir = tmp();
  const st = new Store(dir, WASM);
  await st.open();
  st.setJournal({ office: company.id, desk: 'main' });
  const data = tmp(); // the unit's data folder
  const shared = tmp();
  const env = { schema: SCHEMA_VERSION, appVersion: 't' };
  let orgC: OrgFile = { self: company, parent: unit, children: [], remindDays: 1 };
  let orgU: OrgFile = { self: unit, children: [company], remindDays: 1 };
  const file = path.join(dir, 'ilh.db');
  const headOf = async () => {
    st.flush();
    return (await peekJournal(WASM, file)).head;
  };
  const ansEnv: AnswerEnv = { head: headOf, prune: (n) => st.pruneJournal(n) };
  let clock = 0;
  const at = () => `2026-12-15T10:00:${String(clock++).padStart(2, '0')}`;
  const unitTake = { dataDir: data, schema: SCHEMA_VERSION, validate: (f: string) => st.validate(f) };
  return {
    st,
    shared,
    orgC: () => orgC,
    orgU: () => orgU,
    setU: (o: OrgFile) => (orgU = o),
    copy: path.join(data, 'orgs', company.id, 'ilh.db'),
    file,
    head: headOf,
    send: async () => {
      st.flush();
      const peek = await peekJournal(WASM, file, orgC.acked);
      const r = sendPackage(shared, orgC, at(), env, peek, fs.statSync(file).size, () => fs.readFileSync(file));
      if (!r.ok) throw new Error(r.error);
      orgC = r.org;
      return r;
    },
    unitPoll: async () => {
      const r = await pollFolderAsync(unitTake, orgU, shared, apply as never, undefined, { at, appVersion: 't' });
      orgU = r.org;
      return r;
    },
    companyPoll: async () => {
      const r = await pollFolderAsync({ ...unitTake, dataDir: tmp() }, orgC, shared, apply as never, ansEnv);
      orgC = r.org;
      return r;
    },
    same: () => expect(stateOf(path.join(data, 'orgs', company.id, 'ilh.db'))).toEqual(stateOf(file)),
  };
}

describe('answers through a shared folder', () => {
  it('full -> answer -> changes -> answer; the journal is pruned; a hole asks for a full package', async () => {
    const t = await setup();
    edit(t.st, [1, 2], '2026-12-10');
    expect((await t.send()).kind).toBe('full'); // 'first': nothing answered yet
    const u1 = await t.unitPoll();
    expect(u1.lines.map((l) => l.status)).toEqual(['new']);
    expect(u1.answered).toHaveLength(1);
    expect(answerFilesIn(t.shared)).toHaveLength(1);
    expect(packFilesIn(t.shared)).toHaveLength(0); // the package moved to Διαβάστηκαν
    t.same();

    const c1 = await t.companyPoll();
    expect(c1.lines.map((l) => l.status)).toEqual(['new']);
    expect(answerFilesIn(t.shared)).toHaveLength(0);
    expect(fs.readdirSync(path.join(t.shared, READ_DIR))).toHaveLength(2);
    const acked = t.orgC().acked as Seq;
    expect(acked.n).toBe(t.orgU().children[0].seq?.n);
    const h = await t.head();
    expect(h.first).toBeGreaterThan(acked.n); // the confirmed rows are gone

    edit(t.st, [3], '2026-12-11');
    const s2 = await t.send();
    expect(s2.kind).toBe('changes');
    await t.unitPoll();
    t.same();
    await t.companyPoll();
    expect((t.orgC().acked as Seq).n).toBeGreaterThan(acked.n);
    expect((await t.head()).first).toBeGreaterThan((t.orgC().acked as Seq).n);

    // a hole: the unit's copy is at an older place than the company thinks (a restore of the copy)
    const c = t.orgU().children[0];
    t.setU({ ...t.orgU(), children: [{ ...c, seq: S((c.seq as Seq).base, 1) }] });
    edit(t.st, [4], '2026-12-12');
    expect((await t.send()).kind).toBe('changes');
    const u3 = await t.unitPoll();
    expect(u3.lines[0].status).toBe('old'); // needFull: nothing applied
    expect(t.orgU().children[0].needFull).toBe(true);
    await t.companyPoll();
    expect(t.orgC().acked).toBeUndefined();
    const s4 = await t.send();
    expect(s4).toMatchObject({ kind: 'full', why: 'first' });
    await t.unitPoll();
    expect(t.orgU().children[0].needFull).toBeUndefined();
    t.same();
    await t.companyPoll();
    expect(t.orgC().acked).toBeDefined();
  });

  it('only the newest answer to a child stays; other files stay', async () => {
    const t = await setup();
    edit(t.st, [1], '2026-12-10');
    fs.writeFileSync(path.join(t.shared, 'notes.txt'), 'x');
    const other = { id: 'co-2', level: 'company' as const, name: '2ος Λόχος' };
    // an answer of the unit to ANOTHER child, which must stay
    const orgU2: OrgFile = { ...t.orgU(), children: [company, { ...other, seq: S('x', 1) }] };
    expect(writeAnswer(t.shared, orgU2, other.id, '2026-12-15T09:00:00', 't').ok).toBe(true);
    await t.send();
    await t.unitPoll();
    edit(t.st, [2], '2026-12-11');
    await t.companyPoll();
    await t.send();
    await t.unitPoll();
    const left = answerFilesIn(t.shared).map((f) => readAnswerBytes(fs.readFileSync(f))?.meta.to.id);
    expect(left.sort()).toEqual(['co-1', 'co-2']);
    expect(fs.existsSync(path.join(t.shared, 'notes.txt'))).toBe(true);
  });

  it('a child with no position gets no answer; an old-app office never lists a .gila', async () => {
    const t = await setup();
    const none: OrgFile = { ...t.orgU(), children: [company] };
    expect(writeAnswer(t.shared, none, company.id, '2026-12-15T09:00:00', 't').ok).toBe(false);
    expect(writeAnswer(t.shared, none, 'nobody', '2026-12-15T09:00:00', 't').ok).toBe(false);
    const withSeq: OrgFile = { ...none, children: [{ ...company, seq: S('b', 2) }] };
    const w = writeAnswer(t.shared, withSeq, company.id, '2026-12-15T09:00:00', 't');
    expect(w.ok && w.file.endsWith('.gila')).toBe(true);
    expect(packFilesIn(t.shared)).toEqual([]); // the Phase 1 reader
    if (w.ok) expect(readPack(fs.readFileSync(w.file)).ok).toBe(false);
  });

  it('«Πάρε…» takes an answer from a file; USB and file write nothing by themselves', async () => {
    const t = await setup();
    edit(t.st, [1], '2026-12-10');
    const first = await t.send();
    expect(first.kind).toBe('full');
    const picked = [first.file];
    const taken = await takeFilesAsync(
      {
        dataDir: path.dirname(path.dirname(path.dirname(t.copy))),
        schema: SCHEMA_VERSION,
        validate: (f) => t.st.validate(f),
      },
      t.orgU(),
      picked,
      apply as never,
    );
    t.setU(taken.org);
    expect(answerFilesIn(t.shared)).toHaveLength(0); // nothing by itself
    const usb = tmp();
    const w = writeAnswer(usb, t.orgU(), company.id, '2026-12-15T09:00:00', 't');
    if (!w.ok) throw new Error(w.error);
    const ansEnv: AnswerEnv = { head: t.head, prune: (n) => t.st.pruneJournal(n) };
    const r = await takeFilesAsync(
      { dataDir: tmp(), schema: SCHEMA_VERSION, validate: () => null },
      t.orgC(),
      [w.file],
      apply as never,
      ansEnv,
    );
    expect(r.lines[0]).toMatchObject({ status: 'new' });
    expect(r.org.acked?.n).toBeGreaterThan(0);
    // without an `AnswerEnv` an answer is refused, not crashed on
    const no = await takeFilesAsync(
      { dataDir: tmp(), schema: SCHEMA_VERSION, validate: () => null },
      t.orgC(),
      [w.file],
      apply as never,
    );
    expect(no.lines[0].status).toBe('refused');
    const bad = await takeAnswerBytes(t.orgC(), Buffer.from('junk'), ansEnv);
    expect(bad.ok).toBe(false);
  });
});
