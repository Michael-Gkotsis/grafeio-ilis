// biome-ignore-all format: dense test code, one line per check
// L3.6 part B: `asmClashes` (pure), its words, `clashesOf` on fake copies in a temp folder, and the browser mock.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Store } from '../src/main/db';
import { clashesOf } from '../src/main/shared/db/mirror';
import { asmClashes, clashLine, type ChildOffice, type ClashOffice } from '../src/core/org';
import type { Person } from '../src/core/model/person';
import { orgMock } from '../src/renderer/shared/api/orgMock';
import { fakePeople, fakeState } from './fixtures';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const D = '2026-12-16';
const P = (o: Partial<Person> = {}): Person => ({ ...fakePeople(1)[0], id: 1, asm: '100222', rank: 'ΣΤΡ', last: 'ΠΑΠΑΣ', first: 'ΓΙΑΝΝΗΣ', ...o });
const O = (id: string, people: Person[], o: Partial<ClashOffice> = {}): ClashOffice => ({ id, name: id, people, ...o });

describe('asmClashes', () => {
  it('one ΑΣΜ in the strength of two offices = one clash, rows sorted by inOn (newest last)', () => {
    const r = asmClashes([O('c3', [P({ id: 9, inOn: '2026-12-14' })]), O('c1', [P({ id: 4, inOn: '2026-12-02' })])], D);
    expect(r).toHaveLength(1);
    expect(r[0].asm).toBe('100222');
    expect(r[0].rows.map((x) => [x.officeId, x.pid, x.inOn, x.name])).toEqual([['c1', 4, '2026-12-02', 'ΣΤΡ ΠΑΠΑΣ ΓΙΑΝΝΗΣ'], ['c3', 9, '2026-12-14', 'ΣΤΡ ΠΑΠΑΣ ΓΙΑΝΝΗΣ']]);
  });
  it('out of the strength, empty ΑΣΜ, one office only and a man who joins later never clash', () => {
    expect(asmClashes([O('a', [P()]), O('b', [P({ active: false })])], D)).toEqual([]);
    expect(asmClashes([O('a', [P({ asm: '' })]), O('b', [P({ asm: '  ' })])], D)).toEqual([]);
    expect(asmClashes([O('a', [P(), P({ id: 2 })])], D)).toEqual([]);
    expect(asmClashes([O('a', [P()]), O('b', [P({ inOn: '2026-12-20' })])], D)).toEqual([]);
    expect(asmClashes([], D)).toEqual([]);
  });
  it('the key is the trimmed ΑΣΜ; three offices give three rows; the clashes are sorted by ΑΣΜ', () => {
    const r = asmClashes([O('a', [P({ asm: ' 200 ' }), P({ id: 2, asm: '5' })]), O('b', [P({ asm: '200' }), P({ id: 2, asm: '5' })]), O('c', [P({ asm: '200' })])], D);
    expect(r.map((c) => [c.asm, c.rows.length])).toEqual([['200', 3], ['5', 2]].sort((x, y) => String(x[0]).localeCompare(String(y[0]), 'el', { numeric: true })));
  });
  it('L3.7: a man seconded to an office («Αποσπασμένος») is not a clash with the office he came from, but is with a third one', () => {
    expect(asmClashes([O('a', [P()]), O('b', [P({ attached: true })])], D)).toEqual([]);
    const r = asmClashes([O('a', [P()]), O('b', [P({ attached: true })]), O('c', [P()])], D);
    expect(r[0].rows.map((x) => [x.officeId, !!x.attached])).toEqual([['a', false], ['b', true], ['c', false]]);
  });
  it('the sentence', () => {
    const [c] = asmClashes([O('1ος Λόχος', [P({ id: 4, inOn: '2026-12-02' })]), O('3ος Λόχος', [P({ id: 9, inOn: '2026-12-14' })])], D);
    expect(clashLine(c)).toBe('ΑΣΜ 100222: ΣΤΡ ΠΑΠΑΣ ΓΙΑΝΝΗΣ είναι σε δύναμη στο γραφείο «1ος Λόχος» (από 02/12) και στο γραφείο «3ος Λόχος» (από 14/12).');
  });
});

describe('clashesOf on copies', () => {
  const copy = async (data: string, id: string, edit: (s: ReturnType<typeof fakeState>) => ReturnType<typeof fakeState>) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gi-clash-'));
    const st = new Store(dir, WASM);
    await st.open();
    st.commit(edit(fakeState(6)));
    st.flush();
    fs.mkdirSync(path.join(data, 'orgs', id), { recursive: true });
    fs.copyFileSync(path.join(dir, 'ilh.db'), path.join(data, 'orgs', id, 'ilh.db'));
  };
  const kid = (id: string): ChildOffice => ({ id, level: 'company', name: 'Λόχος ' + id, last: { at: D + 'T08:00:00', file: 'x.gil' } });
  it('finds the man in two copies, ignores a copy with no file and a man out of the strength', async () => {
    const data = fs.mkdtempSync(path.join(os.tmpdir(), 'gi-clash-data-'));
    await copy(data, 'k1', (s) => s);
    await copy(data, 'k2', (s) => ({ ...s, people: s.people.map((p) => ({ ...p, asm: p.id === 2 ? '900000' : '8000' + p.id })) })); // man 2 of k2 has the ASM of man 1 of k1
    await copy(data, 'k3', (s) => ({ ...s, people: s.people.map((p) => ({ ...p, active: false })) })); // all out
    const r = await clashesOf(data, WASM, [kid('k1'), kid('k2'), kid('k3'), kid('k-none')], D);
    expect(r.map((c) => c.asm)).toEqual(['900000']);
    expect(r[0].rows.map((x) => [x.officeId, x.pid, x.at])).toEqual([['k1', 1, D], ['k2', 2, D]]);
    // the copies are not changed
    expect(fs.readdirSync(path.join(data, 'orgs', 'k1'))).toEqual(['ilh.db']);
  }, 60_000);
  it('gap B3: the own office (given by main, never read from a file) takes part and its row is marked own', async () => {
    const data = fs.mkdtempSync(path.join(os.tmpdir(), 'gi-clash-data-'));
    await copy(data, 'k1', (s) => s);
    const mine = O('me', [P({ id: 7, asm: '900001' })], { own: true });
    const r = await clashesOf(data, WASM, [kid('k1')], D, [], mine);
    expect(r.map((c) => c.asm)).toEqual(['900001']);
    expect(r[0].rows.map((x) => [x.officeId, !!x.own])).toEqual([['me', true], ['k1', false]]);
    expect(await clashesOf(data, WASM, [kid('k1')], D, [], O('me', [P({ asm: 'nobody' })], { own: true }))).toEqual([]);
  }, 60_000);
});

describe('mock', () => {
  it('one clash with two offices when there are two children, none otherwise', async () => {
    const r = await orgMock.orgClashes('2026-12-16');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.clashes.length <= 1 && r.clashes.every((c) => c.rows.length === 2)).toBe(true);
  });
});
