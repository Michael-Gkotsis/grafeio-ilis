// biome-ignore-all format: dense test code, one line per check
// PD.1 (Michael, mockup A19/A20): the mix «x ένοπλοι + y άοπλοι, Αυστηρά / Χαλαρά» maps to the stored block both ways.
import { describe, expect, it } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { blocksOf, reshapeBlock, type AppState, type BlockDef } from '../src/shared/domain';
import { glanceOf } from '../src/renderer/features/duty-blocks/model/glance';
import {
  kindHelp, mixOf, mixText, readyMix, seatBoxes, setArmedCount, setKind, setUnarmedCount, toggleSeat, unarmedKeys,
} from '../src/renderer/features/duty-blocks/model/mix';
import { reviewText } from '../src/renderer/features/duty-blocks/model/steps';
import { SEED_BLOCK, blockCommand, initialForm, type BlockF } from '../src/renderer/features/duty-blocks/model/view';
import { fakeState } from './fixtures';

const ctx: Ctx = { today: '2026-10-14', newId: () => 'm1' };
const keys = ['a', 'b', 'c'];
const base = (over: Partial<BlockF> = {}): BlockF => ({ ...initialForm(undefined), name: 'Σκοπιά', nums: 3, armed: true, ...over });
const merge = (f: BlockF, p: Partial<BlockF>): BlockF => ({ ...f, ...p });

describe('PD.1: numbers and presses', () => {
  it('armed + unarmed = seats; changing one changes the other', () => {
    let f = base();
    expect(mixOf(f, keys)).toMatchObject({ total: 3, armed: 3, unarmed: 0, armedKind: 'strict', unarmedKind: 'loose' });
    f = merge(f, setUnarmedCount(f, keys, 1));
    expect(f.armed).toBe(true); expect(f.unarmed).toEqual(['c']);
    expect(mixOf(f, keys)).toMatchObject({ armed: 2, unarmed: 1 });
    f = merge(f, setArmedCount(f, keys, 1));
    expect(mixOf(f, keys)).toMatchObject({ armed: 1, unarmed: 2 });
    expect(f.unarmed).toEqual(['b', 'c']);
    f = merge(f, setUnarmedCount(f, keys, 3));
    expect(f.armed).toBe(false); expect(f.unarmed).toEqual([]);
    expect(mixOf(f, keys)).toMatchObject({ armed: 0, unarmed: 3 });
    f = merge(f, setUnarmedCount(f, keys, 2));
    expect(f.armed).toBe(true); expect(unarmedKeys(f, keys)).toEqual(['b', 'c']);
    expect(merge(f, setUnarmedCount(f, keys, 99)).armed).toBe(false);
  });
  it('a press on a seat box turns it armed or unarmed; the last armed seat gives an unarmed duty', () => {
    let f = base({ unarmed: ['c'] });
    f = merge(f, toggleSeat(f, keys, 'a'));
    expect(f.unarmed).toEqual(['a', 'c']);
    f = merge(f, toggleSeat(f, keys, 'c'));
    expect(f.unarmed).toEqual(['a']);
    f = merge(f, toggleSeat(f, keys, 'a'));
    expect(f.unarmed).toEqual([]); expect(f.armed).toBe(true);
    const all = merge(base({ unarmed: ['a', 'b'] }), toggleSeat(base({ unarmed: ['a', 'b'] }), keys, 'c'));
    expect(all.armed).toBe(false);
    expect(merge(all, toggleSeat(all, keys, 'b')).unarmed).toEqual(['a', 'c']);
  });
  it('the ready buttons and the choices', () => {
    const f = base({ unarmed: ['c'], only: false });
    expect(merge(f, readyMix('armed', keys))).toMatchObject({ armed: true, unarmed: [] });
    expect(merge(f, readyMix('unarmed', keys))).toMatchObject({ armed: false, unarmed: [], only: false });
    expect(merge(f, readyMix('strict', keys))).toMatchObject({ armed: false, only: true });
    expect(setKind('armed', 'loose')).toEqual({ loose: true });
    expect(setKind('unarmed', 'strict')).toEqual({ only: true });
    expect(mixOf(base({ loose: true, only: true, unarmed: ['c'] }), keys)).toMatchObject({ armedKind: 'loose', unarmedKind: 'strict' });
  });
  it('seat boxes: «1ο Ε·αυστ.», «3ο Α·χαλ.»; help lines per kind', () => {
    const b = seatBoxes(base({ unarmed: ['c'] }), keys);
    expect(b.map((x) => x.label + ' ' + x.tag)).toEqual(['1ο Ε·αυστ.', '2ο Ε·αυστ.', '3ο Α·χαλ.']);
    expect(seatBoxes(base({ unarmed: ['c'], loose: true, only: true }), keys).map((x) => x.tag)).toEqual(['Ε·χαλ.', 'Ε·χαλ.', 'Α·αυστ.']);
    expect(kindHelp('armed', 'strict')).toContain('Μόνο όποιος παίρνει όπλο');
    expect(kindHelp('armed', 'loose')).toContain('με προειδοποίηση');
    expect(kindHelp('unarmed', 'loose')).toContain('ένοπλος ή άοπλος');
  });
});

describe('PD.1: the sentence of A20', () => {
  it('«2 ένοπλες αυστηρά, 1 άοπλη χαλαρά»; plain armed and unarmed keep their words', () => {
    const f = base({ unarmed: ['c'] });
    expect(mixText(f, keys)).toBe('2 ένοπλες αυστηρά, 1 άοπλη χαλαρά');
    const posts = keys.map((k) => ({ k, label: k, short: k }));
    const g = glanceOf(f, undefined, posts, []);
    expect(g.arms).toBe('2 ένοπλες αυστηρά, 1 άοπλη χαλαρά');
    expect(reviewText({ ...f, name: 'ΣΚΟΠΙΑ ΠΥΡΟΜΑΧΙΚΩΝ' }, g, 'ΑΣΚΗΣΗ ΔΕΚ')).toContain('3 θέσεις (3) · 2 ένοπλες αυστηρά, 1 άοπλη χαλαρά ·');
    expect(glanceOf(base(), undefined, posts, []).arms).toBe('Ένοπλη');
    expect(glanceOf(base({ loose: true }), undefined, posts, []).arms).toBe('Ένοπλη χαλαρά');
    expect(glanceOf(base({ armed: false, only: true }), undefined, posts, []).arms).toBe('Αυστηρά άοπλη');
  });
});

describe('PD.1: from the form to the stored block and back', () => {
  const s0: AppState = fakeState(5);
  const save = (f: BlockF): BlockDef => {
    const seat = reshapeBlock(SEED_BLOCK, f.nums, f.per, f.name, new Set()).filter((p) => !p.hidden).map((p) => p.k);
    const r = apply(s0, blockCommand(undefined, 'sven', f, false, undefined, seat) as Command, ctx).state;
    return blocksOf(r.settings, 'sven').find((x) => x.name === f.name)!;
  };
  it('all armed: no unarmed seats, loose by choice', () => {
    const b = save(base({ loose: true }));
    expect(b.armed).toBe(true); expect(b.armLoose).toBe(true); expect(b.posts.some((p) => p.unarmed)).toBe(false); expect(b.unarmedStrict).toBeUndefined();
    expect(save(base()).armLoose).toBeUndefined();
  });
  it('all unarmed: not armed, `only` for «Αυστηρά»; the loose flag is not written', () => {
    const b = save(base({ armed: false, only: true, loose: true }));
    expect(b.armed).toBe(false); expect(b.only).toBe('unarmed'); expect(b.armLoose).toBeUndefined();
    expect(save(base({ armed: false })).only).toBeUndefined();
  });
  it('a mix: armed with unarmed seats, armLoose and unarmedStrict', () => {
    const seat = reshapeBlock(SEED_BLOCK, 3, 1, 'Σκοπιά', new Set()).map((p) => p.k);
    const f = base({ unarmed: [seat[2]], loose: true, only: true });
    const b = save(f);
    expect(b.armed).toBe(true); expect(b.armLoose).toBe(true); expect(b.unarmedStrict).toBe(true); expect(b.only).toBeUndefined();
    expect(b.posts.map((p) => !!p.unarmed)).toEqual([false, false, true]);
    // back: the form of the stored block shows the same mix
    const back = initialForm(b);
    expect(back).toMatchObject({ armed: true, loose: true, only: true });
    expect(mixOf(back, b.posts.map((p) => p.k))).toMatchObject({ armed: 2, unarmed: 1, armedKind: 'loose', unarmedKind: 'strict' });
  });
  it('a stale `only` of an armed block is ignored; «Μόνο στελέχη» shows no choice', () => {
    const b = save(base());
    expect(initialForm({ ...b, only: 'unarmed' }).only).toBe(false);
    expect(initialForm({ ...b, only: 'unarmed', armLoose: true, who: 'cadre', cadreGroup: 'x' }).loose).toBe(false);
  });
  it('editBlock turns the choices off with null', () => {
    const b = save(base({ loose: true, unarmed: [] }));
    const f = { ...initialForm(b), loose: false };
    const cmd = blockCommand(b, 'sven', f, false) as Extract<Command, { t: 'editBlock' }>;
    expect(cmd.armLoose).toBeNull(); expect(cmd.unarmedStrict).toBeNull();
  });
});
