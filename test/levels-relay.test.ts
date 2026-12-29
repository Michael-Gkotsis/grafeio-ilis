// L5.3: copies travel up through every level (relay). Real Stores, real packages and answers, files carried by hand.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { gunzipSync } from 'zlib';
import {
  acceptFrom,
  applyTree,
  belowAnswer,
  readOrg,
  readPackMeta,
  relayMode,
  relayPlan,
  treeOf,
  withAcks,
  type OrgFile,
  type Seq,
} from '../src/core/org';
import { answerJson, readAnswer } from '../src/core/org/answers';
import { lineWords } from '../src/core/org/takeWords';
import { makeChangePack, readAnyPack } from '../src/main/features/org/packs';
import { QUEUE_FILES, buildRelay, queueChanges } from '../src/main/features/org/relayUp';
import { writePack } from '../src/main/features/org/service';
import {
  answerBack,
  copyOf,
  deliver,
  edit,
  makeChain,
  ownOf,
  round,
  send,
  settle,
  stampNow,
  tmp,
  type Node,
} from './support/relay-world';

const seq = (n: number, base = 'b'): Seq => ({ base, n });
const co = (id: string, name = id) => ({ id, level: 'company' as const, name });
const raw = (file: string): Record<string, unknown> => JSON.parse(gunzipSync(fs.readFileSync(file)).toString('utf8'));
const same = async (holder: Node, src: Node) => expect(await copyOf(holder, src.id)).toEqual(await ownOf(src));

describe('core: tree, answers and the plan', () => {
  const base: OrgFile = { self: co('U'), children: [co('C1'), co('C2')], remindDays: 1 };

  it('treeOf lists the children and the entries below', () => {
    expect(treeOf({ ...base, below: [{ ...co('P'), up: 'C1', via: 'C1' }] }).map((t) => [t.id, t.up])).toEqual([
      ['C1', 'U'],
      ['C2', 'U'],
      ['P', 'C1'],
    ]);
    expect(treeOf({ self: co('X'), children: [], remindDays: 1 })).toEqual([]);
  });

  it('applyTree replaces the entries of that child, keeps positions, ignores self, children and offices under another child', () => {
    const t1 = applyTree(base, 'C1', [
      { ...co('P'), up: 'C1' },
      { ...co('Q'), up: 'P' },
      { ...co('U'), up: 'C1' },
      { ...co('C2'), up: 'C1' },
      { ...co('Z'), up: 'nobody' },
    ]);
    expect(t1.org.below?.map((b) => [b.id, b.via])).toEqual([
      ['P', 'C1'],
      ['Q', 'C1'],
    ]);
    expect(t1.ignored.sort()).toEqual(['C2', 'U', 'Z']);
    const withSeq: OrgFile = {
      ...t1.org,
      below: t1.org.below?.map((b) => (b.id === 'P' ? { ...b, seq: seq(7), needFull: true as const } : b)),
    };
    // renamed: the position stays; Q left the tree: it leaves `below`
    const t2 = applyTree(withSeq, 'C1', [{ ...co('P', 'Νέο όνομα'), up: 'C1' }]);
    expect(t2.org.below).toEqual([{ ...co('P', 'Νέο όνομα'), up: 'C1', via: 'C1', seq: seq(7), needFull: true }]);
    // P under C2 while it is still under C1: ignored; after C1 let it go it is taken
    expect(applyTree(t2.org, 'C2', [{ ...co('P'), up: 'C2' }]).ignored).toEqual(['P']);
    const gone = applyTree(t2.org, 'C1', []);
    expect(gone.org.below).toBeUndefined();
    expect(applyTree(gone.org, 'C2', [{ ...co('P'), up: 'C2' }]).org.below?.map((b) => [b.id, b.via])).toEqual([
      ['P', 'C2'],
    ]);
    expect(applyTree(base, 'C1', []).org).toBe(base);
  });

  it('acceptFrom takes only an office of the tree of that child', () => {
    const org = applyTree(base, 'C1', [{ ...co('P'), up: 'C1' }]).org;
    expect(acceptFrom(org, 'C1', 'P')?.id).toBe('P');
    expect(acceptFrom(org, 'C2', 'P')).toBeNull();
    expect(acceptFrom(org, 'C1', 'U')).toBeNull();
    expect(acceptFrom(org, 'C1', 'C1')).toBeNull();
    expect(acceptFrom(org, 'C1', 'unknown')).toBeNull();
  });

  it('belowAnswer says the position, or full; withAcks keeps ack, drops sent, sets relayOn only with offices below', () => {
    const org = applyTree(base, 'C1', [
      { ...co('P'), up: 'C1' },
      { ...co('Q'), up: 'C1' },
    ]).org;
    const mark: OrgFile = { ...org, below: org.below?.map((b) => (b.id === 'P' ? { ...b, seq: seq(3) } : b)) };
    expect(belowAnswer(mark, 'C1')).toEqual({ P: seq(3), Q: 'full' });
    expect(belowAnswer(mark, 'C2')).toEqual({});
    const mid: OrgFile = { ...base, relay: { P: { ack: seq(1), sent: seq(5) } } };
    const w = withAcks(mid, { P: seq(4), Q: 'full' });
    expect(w.org.relay).toEqual({ P: { ack: seq(4) }, Q: { ack: 'full' } });
    expect(w.org.relayOn).toBe(true);
    expect(w.pruned).toEqual([{ id: 'P', seq: seq(4) }]);
    const alone: OrgFile = { self: co('A'), children: [], remindDays: 1 };
    expect(withAcks(alone, {}).org).toBe(alone);
    expect(withAcks(mid, undefined).org).toBe(mid);
  });

  it('the answer keeps `below` (even empty) and an older answer has none', () => {
    const meta = {
      v: 1 as const,
      kind: 'answer' as const,
      from: co('U'),
      to: co('C'),
      at: '2026-12-17T10:00:00',
      appVersion: 't',
    };
    const a = readAnswer(
      JSON.parse(
        JSON.stringify(
          answerJson(meta, { seq: seq(2), needFull: false }, [], undefined, undefined, { P: seq(3), Q: 'full' }),
        ),
      ),
    );
    expect(a?.below).toEqual({ P: seq(3), Q: 'full' });
    expect(
      readAnswer(
        JSON.parse(JSON.stringify(answerJson(meta, { seq: null, needFull: false }, [], undefined, undefined, {}))),
      )?.below,
    ).toEqual({});
    expect(
      readAnswer(JSON.parse(JSON.stringify(answerJson(meta, { seq: null, needFull: false }))))?.below,
    ).toBeUndefined();
  });

  it('relayPlan: nothing when confirmed, the queued items every time until the answer, full on a hole, once', () => {
    const q = (from: number, to: number, b = 'b') => ({ base: b, from, to });
    expect(relayPlan(seq(10), seq(10), undefined, [])).toEqual({ kind: 'none' });
    expect(relayPlan(seq(10), seq(6), undefined, [q(5, 8), q(9, 10)])).toEqual({ kind: 'items', take: [0, 1] });
    expect(relayPlan(seq(10), seq(8), seq(10), [q(9, 10)])).toEqual({ kind: 'items', take: [0] }); // sent is not used while ack is a position
    expect(relayPlan(seq(10), seq(6), undefined, [q(8, 10)])).toEqual({ kind: 'full' }); // hole
    expect(relayPlan(seq(10), seq(6), seq(10), [q(8, 10)])).toEqual({ kind: 'none' }); // the full item is on its way
    expect(relayPlan(seq(10), 'full', undefined, [q(1, 10)])).toEqual({ kind: 'full' });
    expect(relayPlan(seq(10), 'full', seq(10), [])).toEqual({ kind: 'none' });
    expect(relayPlan(seq(12), 'full', seq(10), [q(11, 12)])).toEqual({ kind: 'items', take: [0] });
    expect(relayPlan(seq(10), undefined, undefined, [])).toEqual({ kind: 'full' });
    expect(relayPlan(seq(10, 'new'), seq(10, 'old'), undefined, [q(1, 10, 'old')])).toEqual({ kind: 'full' }); // another series
  });

  it('readOrg cleans below, relay and relayOn; readPackMeta cleans tree', () => {
    const org = readOrg(
      {
        self: co('U'),
        children: [co('C1')],
        below: [
          { ...co('P'), up: 'C1', via: 'C1', seq: seq(2), needFull: true },
          { ...co('P'), up: 'C1', via: 'C1' },
          { ...co('U'), up: 'C1', via: 'C1' },
          { ...co('C1'), up: 'C1', via: 'C1' },
          { ...co('X'), up: 'C1', via: 'gone' },
          { ...co('Y'), up: 'lost', via: 'C1' },
          { ...co('Q'), up: 'P', via: 'C1' },
          'junk',
        ],
        relay: { P: { ack: 'full', sent: seq(2) }, Q: { ack: 5 }, R: 'x' },
        relayOn: true,
      },
      () => 'n',
    );
    expect(org.below?.map((b) => b.id)).toEqual(['P', 'Q']);
    expect(org.below?.[0]).toMatchObject({ seq: seq(2), needFull: true });
    expect(org.relay).toEqual({ P: { ack: 'full', sent: seq(2) } });
    expect(org.relayOn).toBe(true);
    const bare = readOrg({ self: co('U'), children: [], relayOn: 1, below: [], relay: [] }, () => 'n');
    expect(bare.below).toBeUndefined();
    expect(bare.relay).toBeUndefined();
    expect(bare.relayOn).toBeUndefined();
    const meta = {
      v: 1,
      from: co('C'),
      to: co('U'),
      at: 'a',
      schema: 1,
      appVersion: '',
      tree: [{ ...co('P'), up: 'C' }, { ...co('P'), up: 'C' }, { ...co('Z') }, 5],
    };
    expect(readPackMeta(meta)?.tree).toEqual([{ ...co('P'), up: 'C' }]);
    expect(readPackMeta({ ...meta, tree: 'x' })?.tree).toBeUndefined();
    expect(readPackMeta({ ...meta, tree: [] })?.tree).toEqual([]);
  });

  it('a line says how many offices came with the package', () => {
    const line = lineWords({
      status: 'new',
      text: 't',
      facts: { kind: 'changes', office: 'Μ', rows: 2, relay: { offices: 3, full: 1 } },
    });
    expect(line.text).toContain('Μαζί: 3 γραφεία από κάτω (1 πλήρες).');
    const plain = lineWords({ status: 'new', text: 't', facts: { kind: 'changes', office: 'Μ', rows: 2 } });
    expect(plain.text).not.toContain('Μαζί');
  });
});

describe('three hops: Διμοιρία -> Λόχος -> Μονάδα -> Ταξιαρχία', () => {
  it('full then changes: the brigade copy of the platoon equals the platoon database', async () => {
    const [B, U, C, P] = await makeChain(['B', 'U', 'C', 'P']);
    edit(P, 0);
    edit(P, 1);
    edit(C, 2);
    await settle([B, U, C, P]);
    await same(U, C);
    await same(U, P);
    await same(B, U);
    await same(B, C);
    await same(B, P);
    expect(B.org.below?.map((b) => [b.id, b.via, b.up]).sort()).toEqual([
      ['C', 'U', 'U'],
      ['P', 'U', 'C'],
    ]);
    // changes now: a few edits at the bottom travel as small change items, not full copies
    for (let k = 3; k < 8; k++) {
      edit(P, k);
      if (k % 2) edit(C, k);
      await round(P, C);
      await round(C, U);
      await round(U, B);
    }
    await settle([B, U, C, P]);
    await same(B, P);
    await same(B, C);
    await same(B, U);
    const last = await send(U);
    expect((raw(last).relay as unknown[] | undefined)?.length ?? 0).toBe(0); // nothing new: nothing to carry
  });

  it('the lines say what came with the package', async () => {
    const [B, U, C, P] = await makeChain(['B', 'U', 'C', 'P']);
    edit(P, 0);
    await settle([B, U, C, P], 2);
    edit(P, 1);
    await round(P, C);
    await round(C, U);
    const file = await send(U);
    const r = await deliver(B, file);
    expect(r.ok && r.facts?.relay?.offices).toBeGreaterThan(0);
  });

  it('a lost package of the middle office: the next one carries the same items again', async () => {
    const [B, U, C, P] = await makeChain(['B', 'U', 'C', 'P']);
    edit(P, 0);
    await settle([B, U, C, P]);
    edit(P, 1);
    await round(P, C);
    await send(C); // lost: nobody takes it
    edit(P, 2);
    await round(P, C);
    await round(C, U);
    await settle([B, U, C, P], 2);
    await same(U, P);
    await same(B, P);
  });

  it('a hole in the queue sends one full item; a hole at the office above asks for a full one', async () => {
    const [B, U, C, P] = await makeChain(['B', 'U', 'C', 'P']);
    edit(P, 0);
    await settle([B, U, C, P]);
    edit(P, 1);
    await round(P, C);
    fs.rmSync(path.join(C.dir, 'orgs', 'P', 'up'), { recursive: true, force: true });
    edit(P, 2);
    await round(P, C);
    const f = await send(C);
    const items = (raw(f).relay as { db?: string; rows?: unknown }[]) ?? [];
    expect(items.some((i) => typeof i.db === 'string')).toBe(true);
    await deliver(U, f);
    await answerBack(U, C);
    await same(U, P);
    // the office above lost its place in the series: its answer says 'full', and the next package has a full item
    edit(P, 3);
    await round(P, C);
    U.org = { ...U.org, below: U.org.below?.map((b) => (b.id === 'P' ? { ...b, seq: { ...b.seq!, n: 0 } } : b)) };
    await round(C, U);
    expect(belowAnswerOf(U, 'C')['P']).toBe('full');
    await answerBack(U, C);
    expect(C.org.relay?.P?.ack).toBe('full');
    const g = await send(C);
    expect((raw(g).relay as { db?: string }[]).some((i) => typeof i.db === 'string')).toBe(true);
    await deliver(U, g);
    await same(U, P);
  });

  it('an older office above (no `below` in its answers) gets no relay after its first answer', async () => {
    const [B, U, C, P] = await makeChain(['B', 'U', 'C', 'P']);
    edit(P, 0);
    edit(C, 1);
    await round(P, C, ['below']);
    const first = await round(C, U, ['below']);
    expect('relay' in raw(first)).toBe(true); // it ignores the field it does not know
    for (let t = 0; t < 3; t++) {
      edit(P, t);
      await round(P, C, ['below']);
      const f = await round(C, U, ['below']);
      expect('relay' in raw(f)).toBe(false);
    }
    expect(C.org.relayOn).toBeUndefined();
    void B;
  });

  it('a tree change: an office removed leaves `below` (its folder stays), a new name arrives, a new office comes', async () => {
    const [B, U, C, P] = await makeChain(['B', 'U', 'C', 'P']);
    edit(P, 0);
    await settle([B, U, C, P]);
    expect(B.org.below?.map((b) => b.id).sort()).toEqual(['C', 'P']);
    C.org = { ...C.org, children: C.org.children.map((c) => ({ ...c, name: 'Άλλο όνομα' })) };
    await round(C, U);
    expect(U.org.below?.find((b) => b.id === 'P')?.name).toBe('Άλλο όνομα');
    await round(U, B);
    expect(B.org.below?.find((b) => b.id === 'P')?.name).toBe('Άλλο όνομα');
    C.org = { ...C.org, children: [] };
    await round(C, U);
    await round(U, B);
    expect(U.org.below).toBeUndefined();
    expect(B.org.below?.map((b) => b.id)).toEqual(['C']);
    expect(fs.existsSync(path.join(B.dir, 'orgs', 'P', 'ilh.db'))).toBe(true);
  });

  it('refuses items of an office that is not in the tree, the parent itself and a direct child', async () => {
    const [B, U, C, P] = await makeChain(['B', 'U', 'C', 'P']);
    edit(P, 0);
    await settle([B, U, C, P]);
    edit(P, 1);
    await round(P, C);
    const good = readAnyPack(fs.readFileSync(await send(C)));
    if (!good.ok) throw new Error(good.error);
    const idsBefore = U.org.below?.map((b) => b.id);
    const seqBefore = U.org.below?.find((b) => b.id === 'P')?.seq;
    const junk = Buffer.from('not a database');
    const fake = (id: string) => ({ meta: { ...good.meta, from: co(id), to: U.org.self, seq: seq(1) }, db: junk });
    const pack = makeChangePack(
      { ...good.meta, kind: 'changes', seq: { base: 'x', from: 1, to: 0 } },
      [],
      [fake('zzz-unknown'), fake('U'), fake('C')],
    );
    const dir = tmp();
    const file = path.join(dir, 'x.gil');
    fs.writeFileSync(file, pack);
    const r = await deliver(U, file);
    expect(r.ok).toBe(true);
    expect(U.org.below?.map((b) => b.id)).toEqual(idsBefore);
    expect(U.org.below?.find((b) => b.id === 'P')?.seq).toEqual(seqBefore);
    expect(fs.existsSync(path.join(U.dir, 'orgs', 'zzz-unknown'))).toBe(false);
    expect(U.org.below?.some((b) => b.id === 'U' || b.id === 'C')).toBe(false);
    await same(U, C);
  });

  it('a queue of more than 30 files is dropped and a full item goes', async () => {
    const [B, U, C, P] = await makeChain(['B', 'U', 'C', 'P']);
    edit(P, 0);
    await settle([B, U, C, P]);
    const meta = { v: 1 as const, from: P.office, to: C.office, at: stampNow(), schema: 1, appVersion: 't' };
    const have = C.org.children[0].seq!;
    for (let i = 1; i <= QUEUE_FILES + 1; i++)
      queueChanges(
        C.dir,
        'P',
        { ...meta, kind: 'changes', seq: { base: have.base, from: have.n + i, to: have.n + i } },
        [{ n: have.n + i, tbl: 'kv', key: 'k', data: '1' }],
      );
    expect(
      fs.existsSync(path.join(C.dir, 'orgs', 'P', 'up')) ? fs.readdirSync(path.join(C.dir, 'orgs', 'P', 'up')) : [],
    ).toEqual([]);
    const out = buildRelay(C.dir, { ...C.org, relay: { P: { ack: 'full' } } }, stampNow(), 1, 't');
    expect(out.items.length).toBe(1);
    expect(out.items[0].db).toBeDefined();
  });

  it('a company alone writes the package it wrote before: no tree, no relay', async () => {
    const [B, U, C, P] = await makeChain(['B', 'U', 'C', 'P']);
    edit(P, 0);
    const full = await send(P);
    expect(Object.keys(raw(full))).toEqual(['meta', 'db']);
    expect('tree' in (raw(full).meta as object)).toBe(false);
    await deliver(C, full);
    await answerBack(C, P);
    edit(P, 1);
    const ch = await send(P);
    expect(Object.keys(raw(ch))).toEqual(['meta', 'rows']);
    expect('tree' in (raw(ch).meta as object)).toBe(false);
    expect(P.org.relayOn).toBeUndefined();
    expect(P.org.relay).toBeUndefined();
    const w = writePack(tmp(), { ...P.org, children: [] }, Buffer.from('x'), stampNow(), {
      schema: 1,
      appVersion: 't',
    });
    expect(w.ok && Object.keys(raw(w.file))).toEqual(['meta', 'db']);
    void B;
    void U;
  });

  it('before the office above answered, every package has the tree and a full item of each office below', async () => {
    const [B, U, C, P] = await makeChain(['B', 'U', 'C', 'P']);
    edit(P, 0);
    await round(P, C);
    const items = (f: string) => (raw(f).relay as { meta: { from: { id: string } }; db?: string }[]) ?? [];
    const lost = await send(C); // never arrives: the next one carries the same again
    const next = await send(C);
    for (const f of [lost, next]) {
      expect((raw(f).meta as { tree?: { id: string }[] }).tree?.map((t) => t.id)).toEqual(['P']);
      expect(items(f).map((i) => [i.meta.from.id, typeof i.db])).toEqual([['P', 'string']]);
    }
    expect(C.org.relay).toBeUndefined(); // nothing is noted as sent before an answer
    const r = await deliver(U, next);
    expect(r.ok && r.facts?.relay).toEqual({ offices: 1, full: 1 });
    await same(U, P);
    // the first answer of a new app: from here the positions decide
    await answerBack(U, C);
    expect(C.org.relayOn).toBe(true);
    expect('relay' in raw(await send(C))).toBe(false);
    void B;
  });

  it('a company with offices below and no office above, or with nothing below, carries nothing', () => {
    const top: OrgFile = { self: co('U'), children: [co('C1')], remindDays: 1 };
    expect(relayMode(top)).toBe('off');
    expect(relayMode({ ...top, parent: co('B') })).toBe('first');
    expect(relayMode({ ...top, parent: co('B'), acked: seq(1) })).toBe('off');
    expect(relayMode({ ...top, parent: co('B'), ackedAt: '2026-12-17T10:00:00' })).toBe('off');
    expect(relayMode({ ...top, parent: co('B'), relayOn: true })).toBe('on');
    expect(relayMode({ ...top, children: [], parent: co('B') })).toBe('off');
  });
});

function belowAnswerOf(n: Node, childId: string) {
  return belowAnswer(n.org, childId);
}
