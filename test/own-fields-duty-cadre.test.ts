// A service that asks for a value of an own field, στελέχη: the fill of the schedule and of the «Μόνο στελέχη» posts, the
// reasons of a member, the «Ποιος κάνει τι» cell, and that data without `need` behaves as before. Only fake names.
import { describe, expect, it } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { blocksOf, type AppState, type CadreDutyCfg, type CadreService } from '../src/shared/domain';
import { autoFill, dutyCfgOf, eligibility, monthCheck, serviceOf } from '../src/shared/cadreDuty';
import { fillDay, pickPeople, postsOf } from '../src/shared/rules';
import { availShare } from '../src/core/cadre/dutyAvail';
import { fillSeats } from '../src/core/cadre/dutyFill';
import { serviceCell } from '../src/core/cadre/whoCadre';
import { needWarn, servicesAsking } from '../src/core/duty/needRule';
import type { BlockNeed } from '../src/core/model/duty';
import { mergeStates } from '../src/core/org/merge';
import type { OwnField } from '../src/core/model/ownField';
import { needWhyOf } from '../src/renderer/features/cadre-duty-set/model/cadreDutyView';
import { fakeState } from './fixtures';

let seq = 0;
const D0 = '2026-12-01';
const YM = '2026-12';
const ctx: Ctx = { today: D0, newId: () => 'q' + ++seq };
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const dd = (i: number) => YM + '-' + String(i).padStart(2, '0');

const NEED: BlockNeed = { list: [{ k: 'of:f1', rule: { op: 'any', v: ['Γ', 'Δ'] } }] };
const LOOSE: BlockNeed = { ...NEED, loose: true };
const WARN = 'Χαλαρά: δεν έχει Δίπλωμα: Γ ή Δ';

const svc = (id: string, need?: BlockNeed): CadreService => ({
  id,
  name: 'Υπηρεσία ' + id,
  short: id.toUpperCase(),
  perDay: 1,
  h24: false,
  hkCol: '',
  ...(need ? { need } : {}),
});
const cfg = (...services: CadreService[]): Partial<CadreDutyCfg> => ({
  groups: [{ id: 'g', name: 'Ομάδα', services }],
  limits: { off: { base: 31, extra: 0 }, nco: { base: 31, extra: 0 } },
  rest: 0,
  carry: false,
  fairHol: false,
});

/** A unit with `k` members in group g; `holders` are the places (0-based) of the members with the licence. */
function team(services: CadreService[], k = 3, holders: number[] = [1], field: Partial<OwnField> = {}) {
  let s = run(fakeState(30), { t: 'setSettings', settings: { cadreDuty: cfg(...services) }, text: 'δ' });
  s = { ...s, people: s.people.map((p) => ({ ...p, post: null })) };
  for (let i = 0; i < k; i++)
    s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΣΤΕΛΕΧΟΣ' + 'ΑΒΓΔΕ'[i], first: 'Ο' } });
  for (const c of s.cadreList) s = run(s, { t: 'setCadreDutyOf', cid: c.id, person: { group: 'g' } });
  const ids = s.cadreList.map((c) => c.id);
  const own: OwnField = {
    id: 'f1',
    desk: 'main',
    name: 'Δίπλωμα',
    kind: 'list',
    items: ['Β', 'Γ', 'Δ'],
    who: 'c',
    vals: Object.fromEntries(holders.map((i) => ['c:' + ids[i], 'Γ'])),
    ...field,
  };
  return { s: { ...s, ownFields: [own] } as AppState, ids };
}
const who = (s: AppState, sv: string) =>
  autoFill(s, YM)
    .add.filter((x) => x.svc === sv)
    .map((x) => x.cid);
const emptyOf = (s: AppState, sv: string) => autoFill(s, YM).empty.filter((x) => x.svc === sv).length;
const cadre = (s: AppState, id: string) => s.cadreList.find((c) => c.id === id)!;

describe('the fill of a service of στελέχη', () => {
  it('«Αυστηρά»: only the member with the value goes in; with none the place stays empty', () => {
    const { s, ids } = team([svc('a', NEED)]);
    expect(new Set(who(s, 'a'))).toEqual(new Set([ids[1]]));
    expect(autoFill(s, YM).add).toHaveLength(31);
    const none = team([svc('a', NEED)], 3, []);
    expect(autoFill(none.s, YM).add).toEqual([]);
    expect(emptyOf(none.s, 'a')).toBe(31);
  });
  it('«Χαλαρά»: the member with the value first; without him another goes in and the result says it', () => {
    const { s, ids } = team([svc('a', LOOSE)]);
    const r = autoFill(s, YM);
    expect(new Set(r.add.map((x) => x.cid))).toEqual(new Set([ids[1]]));
    expect(r.loose).toBeUndefined();
    const none = team([svc('a', LOOSE)], 2, []);
    const n = autoFill(none.s, YM);
    expect(n.add).toHaveLength(31);
    expect(n.loose).toHaveLength(31);
    expect(n.loose![0]).toMatchObject({ svc: 'a', text: WARN });
  });
  it('the service that asks is filled before the others, so the only holder is kept for it', () => {
    // one holder, one day: without the order the first service (no need) could take him and leave «b» empty
    const { s, ids } = team([svc('a'), svc('b', NEED)], 2, [0]);
    expect(new Set(who(s, 'b'))).toEqual(new Set([ids[0]]));
    expect(who(s, 'b')).toHaveLength(31);
    expect(who(s, 'a')).toHaveLength(31);
    const strict = team([svc('a', LOOSE), svc('b', NEED)], 2, [0]);
    expect(who(strict.s, 'b')).toHaveLength(31);
  });
  it('a hidden field is still judged; a field that is gone is held by nobody', () => {
    const hidden = team([svc('a', NEED)], 3, [2], { hidden: true });
    expect(new Set(who(hidden.s, 'a'))).toEqual(new Set([hidden.ids[2]]));
    const gone = { ...team([svc('a', NEED)]).s, ownFields: [] };
    expect(autoFill(gone, YM).add).toEqual([]);
  });
  it('data without `need` gives the same result as before own fields existed', () => {
    const { s } = team([svc('a'), svc('b')]);
    const { ownFields: _o, ...old } = s;
    expect(autoFill(s, YM)).toEqual(autoFill(old as AppState, YM));
    expect('loose' in autoFill(s, YM)).toBe(false);
  });
});

describe('the reasons and the numbers of a member', () => {
  it('`eligibility`: a restriction for «Αυστηρά», a warning for «Χαλαρά», nothing with the value', () => {
    const { s, ids } = team([svc('a', NEED), svc('b', LOOSE)]);
    const codes = (id: string, sv: string) =>
      eligibility(s, cadre(s, id), dd(2), serviceOf(dutyCfgOf(s.settings), sv)!.svc);
    expect(codes(ids[0], 'a')).toContainEqual({ code: 'need', text: 'Ζητά Δίπλωμα: Γ ή Δ' });
    expect(codes(ids[0], 'b')).toContainEqual({ code: 'needw', text: WARN });
    expect(codes(ids[1], 'a')).toEqual([]);
  });
  it('a hand duty of a man without the value is in «Έλεγχος» only for «Αυστηρά»', () => {
    const { s, ids } = team([svc('a', NEED), svc('b', LOOSE)]);
    const t = run(run(s, { t: 'saveCadreDuty', duty: { date: dd(2), svc: 'a', cid: ids[0], why: 'λ' } }), {
      t: 'saveCadreDuty',
      duty: { date: dd(3), svc: 'b', cid: ids[0], why: 'λ' },
    });
    expect(monthCheck(t, YM).broken.map((x) => x.svc)).toEqual(['A']);
  });
  it('`availShare`: a member who can never do any service of his groups counts 0', () => {
    const { s, ids } = team([svc('a', NEED)]);
    expect(availShare(s, cadre(s, ids[0]), YM)).toBe(0);
    expect(availShare(s, cadre(s, ids[1]), YM)).toBe(1);
    const l = team([svc('a', LOOSE)]);
    expect(availShare(l.s, cadre(l.s, l.ids[0]), YM)).toBe(1);
  });
  it('«Ποιος κάνει τι»: the cell says what he lacks, only for «Αυστηρά»', () => {
    const { s, ids } = team([svc('a', NEED), svc('b', LOOSE)]);
    const v = (id: string) => serviceOf(dutyCfgOf(s.settings), id)!.svc;
    expect(serviceCell(s, cadre(s, ids[0]), v('a'), D0)).toEqual({ kind: 'need', text: 'A: ζητά Δίπλωμα: Γ ή Δ' });
    expect(serviceCell(s, cadre(s, ids[1]), v('a'), D0)).toEqual({ kind: 'yes' });
    expect(serviceCell(s, cadre(s, ids[0]), v('b'), D0)).toEqual({ kind: 'yes' });
  });
});

/** The same team with a «Μόνο στελέχη» duty of group g that counts as service `a`. */
function withPost(services: CadreService[], need?: BlockNeed, holders = [1]) {
  const t = team(services, 3, holders);
  const s = run(t.s, {
    t: 'addBlock',
    phase: t.s.settings.phase,
    name: 'Αξκός',
    armed: false,
    n: 1,
    hrs: '',
    who: 'cadre',
    cadreGroup: 'g',
    cadreAs: 'a',
    ...(need ? { need } : {}),
  });
  const k = blocksOf(s.settings).find((b) => b.name === 'Αξκός')!.posts[0].k;
  return { s, k, ids: t.ids };
}
const post = (s: AppState, k: string) => postsOf(s.settings).find((p) => p.k === k)!;

describe('a «Μόνο στελέχη» block', () => {
  it('with no need of its own it asks what the service it counts as asks', () => {
    const { s, k, ids } = withPost([svc('a', NEED)]);
    const r = fillSeats(s, dd(2));
    expect(r.put).toEqual([{ k, cid: ids[1] }]);
    const none = withPost([svc('a', NEED)], undefined, []);
    expect(fillSeats(none.s, dd(2)).empty).toEqual([{ k: none.k, group: 'g', need: 'Δίπλωμα: Γ ή Δ' }]);
    const day = fillDay(none.s, dd(2), null, fillSeats);
    expect(day.empty).toContain(none.k);
  });
  it('its own need wins over the need of the service', () => {
    const other: BlockNeed = { list: [{ k: 'of:f1', rule: { op: 'any', v: ['Β'] } }] };
    const { s, ids, k } = withPost([svc('a', other)], NEED);
    expect(fillSeats(s, dd(2)).put).toEqual([{ k, cid: ids[1] }]);
  });
  it('a «Χαλαρά» need of the service warns on the seat, for a man put in by hand too', () => {
    const { s, k, ids } = withPost([svc('a', LOOSE)], undefined, [1]);
    const pid = pickPeople(s).find((p) => p.cid === ids[0])!.id;
    const put = run(s, { t: 'assign', date: dd(2), k, pid, cid: ids[0] } as Command);
    expect(needWarn(put, dd(2), put.guards[dd(2)][k], post(put, k))).toBe(WARN);
    expect(fillSeats(withPost([svc('a', LOOSE)], undefined, []).s, dd(2)).loose).toHaveLength(1);
  });
  it('without any need the post is filled as before', () => {
    const { s, k } = withPost([svc('a')]);
    const { ownFields: _o, ...old } = s;
    expect(fillSeats(s, dd(2))).toEqual(fillSeats(old as AppState, dd(2)));
    expect(fillSeats(s, dd(2)).put.map((x) => x.k)).toEqual([k]);
  });
});

describe('what is stored', () => {
  it('the settings keep `need`, drop junk, and the services that ask are named', () => {
    const junk = { ...svc('b'), need: { list: [{ k: 'x' }] } } as unknown as CadreService;
    const { s } = team([svc('a', { ...LOOSE }), junk]);
    const out = dutyCfgOf(s.settings).groups[0].services;
    expect(out[0].need).toEqual(LOOSE);
    expect('need' in out[1]).toBe(false);
    expect(servicesAsking(s, 'f1')).toEqual(['Υπηρεσία a']);
  });
  it('a rule that is not ready closes «Αποθήκευση» with the name of the service', () => {
    const { s } = team([svc('a', NEED)]);
    const groups = dutyCfgOf(s.settings).groups;
    expect(needWhyOf(s.ownFields, groups)).toBe('');
    const bad = [{ ...groups[0], services: [svc('a', { list: [{ k: 'of:f1', rule: { op: 'any' } }] })] }];
    expect(needWhyOf(s.ownFields, bad)).toBe('«Υπηρεσία a»: Συμπλήρωσε τον όρο «Δίπλωμα»');
  });
});

describe('the joined state of a higher office', () => {
  it('has no `need`: the own fields of an office do not travel there, so no duty is marked for lack of them', () => {
    const { s } = team([svc('a', NEED)]);
    const office = { id: 'o1', name: '1ος Λόχος', level: 'company' } as const;
    const joined = mergeStates([{ office, state: s }], s.settings);
    const services = dutyCfgOf(joined.settings).groups.flatMap((g) => g.services);
    expect(services).toHaveLength(1);
    expect('need' in services[0]).toBe(false);
  });
});
