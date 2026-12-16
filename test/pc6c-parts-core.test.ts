// PC.6c (Michael 15/12, mockup C14): the line «Αξιωματικοί:» with a format, and the own parts of the back page.
//
// Purpose: with no `offFmt` and no `parts` every line is what it was; a format, «—», every source (column, duty, text), the order,
//   a part that is off, a part with nobody; the text picture of the back page. Only made-up names.
// Does NOT: write a paper (test/pc6c-parts-paper.test.ts) or draw a screen (test/pc6c-parts-screen.test.ts).
// Covering: src/core/cadre/hkOff.ts, src/core/hkai/hkOwnParts.ts, src/core/hkai/backPicture.ts.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, HkPart, HkaiSettings } from '../src/shared/domain';
import { hkOffText } from '../src/shared/cadre';
import { hkOffLine } from '../src/core/cadre/hkOff';
import { backPicture } from '../src/core/hkai/backPicture';
import { hkOwnLine, hkOwnLines } from '../src/core/hkai/hkOwnParts';
import { postsOn } from '../src/core/duty/posts';
import { fakeState } from './fixtures';

const D = '2026-10-17';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'x' + ++n }).state;
const hkai = (s: AppState, h: HkaiSettings): AppState => run(s, { t: 'setSettings', settings: { hkai: h }, text: 'x' });

/** Two cadre members, the officer is on duty inside the camp (column `yp`) on D. */
function withOfficer(): AppState {
  let s = fakeState(10);
  s = run(s, {
    t: 'saveCadre',
    cadre: { rank: 'ΙΛΧΟΣ', hk: 'Ίλαρχοι', last: 'ΥΠΟΘΕΤΙΚΟΣ', first: 'ΓΙΑΝΝΗΣ', spec: 'ΠΖ' },
  });
  s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΔΟΚΙΜΙΔΗΣ', first: 'ΔΟΚΙΜΟΣ' } });
  return run(s, { t: 'addCadreAbs', abs: { cid: s.cadreList[0].id, kind: 'yp', from: D, to: D } });
}
const part = (p: Partial<HkPart> & Pick<HkPart, 'id' | 'src'>): HkPart => ({ title: 'ΕΝΟΤΗΤΑ', ...p });

describe('«Αξιωματικοί:» with a format', () => {
  it('no offFmt = the text of hkOffText, word for word', () => {
    const s = withOfficer();
    expect(hkOffLine(s, D)).toBe(hkOffText(s, D));
    expect(hkOffLine(s, D)).toBe('ΙΛΧΟΣ ΥΠΟΘΕΤΙΚΟΣ ΓΙΑΝΝΗΣ');
    expect(hkOffLine(s, '2026-10-18')).toBe('');
  });
  it('a format writes each officer with it; empty brackets go', () => {
    const s = hkai(withOfficer(), { offFmt: { fmt: '{1} ({2}) {3} {4}' } });
    expect(hkOffLine(s, D)).toBe('ΙΛΧΟΣ (ΠΖ) ΥΠΟΘΕΤΙΚΟΣ ΓΙΑΝΝΗΣ');
    const t = hkai(withOfficer(), { offFmt: { fmt: '{3} {4}' } });
    expect(hkOffLine(t, D)).toBe('ΥΠΟΘΕΤΙΚΟΣ ΓΙΑΝΝΗΣ');
  });
  it('«—» only when nobody has the duty; the hand text of the day still wins', () => {
    const none = hkai(fakeState(5), { offFmt: { dash: true } });
    expect(hkOffLine(none, D)).toBe('—');
    expect(hkOffLine(hkai(fakeState(5), { offFmt: { fmt: '{3}' } }), D)).toBe('');
    const manual = { ...none, hkaiManual: { [D]: { cells: {}, text: { off: 'ΑΝΘΛΓΟΣ ΑΛΛΟΣ' } } } };
    expect(hkOffLine(manual, D)).toBe('ΑΝΘΛΓΟΣ ΑΛΛΟΣ');
    // dash alone, with an officer on duty: the old text
    expect(hkOffLine(hkai(withOfficer(), { offFmt: { dash: true } }), D)).toBe('ΙΛΧΟΣ ΥΠΟΘΕΤΙΚΟΣ ΓΙΑΝΝΗΣ');
  });
});

/** Two cadre services (ΑΥΔΜ, ΕΕΑΣ); the officer has ΕΕΑΣ, the NCO has ΑΥΔΜ on D. */
function withServices(): AppState {
  const s = withOfficer();
  const svc = (id: string, name: string) => ({ id, name, short: name, perDay: 1, h24: true, hkCol: '' });
  return {
    ...s,
    cadreDuties: [
      { id: 'd1', date: D, svc: 'eeas', cid: s.cadreList[0].id },
      { id: 'd2', date: D, svc: 'aydm', cid: s.cadreList[1].id },
    ],
    settings: {
      ...s.settings,
      cadreDuty: {
        groups: [
          { id: 'g1', name: 'Στελέχη', services: [svc('aydm', 'ΑΥΔΜ'), svc('eeas', 'ΕΕΑΣ'), svc('free', 'ΕΛΕΥΘΕΡΗ')] },
        ],
        limits: { off: { base: 3, extra: 1 }, nco: { base: 4, extra: 1 } },
        rest: 1,
        carry: true,
        fairHol: true,
      },
    },
  };
}

describe('«Αξιωματικοί:» one line for each cadre service', () => {
  it('writes «Υπηρεσία: person» in the stored order, with the default person text', () => {
    const a = hkai(withServices(), { offFmt: { svc: ['eeas', 'aydm'] } });
    expect(hkOffLine(a, D)).toBe('ΕΕΑΣ: ΙΛΧΟΣ ΥΠΟΘΕΤΙΚΟΣ ΓΙΑΝΝΗΣ, ΑΥΔΜ: ΛΧΙΑΣ ΔΟΚΙΜΙΔΗΣ ΔΟΚΙΜΟΣ');
  });
  it('the format writes each person', () => {
    const a = hkai(withServices(), { offFmt: { svc: ['aydm', 'eeas'], fmt: '{1} ({2}) {3} {4}' } });
    expect(hkOffLine(a, D)).toBe('ΑΥΔΜ: ΛΧΙΑΣ ΔΟΚΙΜΙΔΗΣ ΔΟΚΙΜΟΣ, ΕΕΑΣ: ΙΛΧΟΣ (ΠΖ) ΥΠΟΘΕΤΙΚΟΣ ΓΙΑΝΝΗΣ');
  });
  it('a service with nobody: «—» with dash, else left out; nothing left = empty', () => {
    expect(hkOffLine(hkai(withServices(), { offFmt: { svc: ['aydm', 'free'], dash: true } }), D)).toBe(
      'ΑΥΔΜ: ΛΧΙΑΣ ΔΟΚΙΜΙΔΗΣ ΔΟΚΙΜΟΣ, ΕΛΕΥΘΕΡΗ: —',
    );
    expect(hkOffLine(hkai(withServices(), { offFmt: { svc: ['aydm', 'free'] } }), D)).toBe(
      'ΑΥΔΜ: ΛΧΙΑΣ ΔΟΚΙΜΙΔΗΣ ΔΟΚΙΜΟΣ',
    );
    expect(hkOffLine(hkai(withServices(), { offFmt: { svc: ['free'] } }), D)).toBe('');
  });
  it('an id that is no longer in the settings is skipped; empty svc = the old text; the hand text wins', () => {
    expect(hkOffLine(hkai(withServices(), { offFmt: { svc: ['gone', 'eeas'] } }), D)).toBe(
      'ΕΕΑΣ: ΙΛΧΟΣ ΥΠΟΘΕΤΙΚΟΣ ΓΙΑΝΝΗΣ',
    );
    expect(hkOffLine(hkai(withServices(), { offFmt: { svc: [], fmt: '{3}' } }), D)).toBe('ΥΠΟΘΕΤΙΚΟΣ');
    const a = hkai(withServices(), { offFmt: { svc: ['eeas'] } });
    const manual = { ...a, hkaiManual: { [D]: { cells: {}, text: { off: 'ΑΝΘΛΓΟΣ ΑΛΛΟΣ' } } } };
    expect(hkOffLine(manual, D)).toBe('ΑΝΘΛΓΟΣ ΑΛΛΟΣ');
  });
});

describe('the own parts', () => {
  it('no parts stored = no lines', () => {
    expect(hkOwnLines(withOfficer(), D)).toEqual([]);
    expect(hkOwnLines(hkai(withOfficer(), { parts: [] }), D)).toEqual([]);
  });
  it('a column: the people of the column, in capitals, with the default format', () => {
    const s = hkai(withOfficer(), { parts: [part({ id: 'p1', title: 'Υπηρεσία', src: { k: 'state', col: 'yp' } })] });
    expect(hkOwnLines(s, D)).toEqual(['ΥΠΗΡΕΣΙΑ: ΙΛΧΟΣ (ΠΖ) ΥΠΟΘΕΤΙΚΟΣ ΓΙΑΝΝΗΣ']);
    // a part with nobody writes nothing
    expect(hkOwnLines(s, '2026-10-18')).toEqual([]);
  });
  it('a duty: the people on its seats; a man twice is written once', () => {
    let s = fakeState(10);
    const post = postsOn(s.settings, D).find((p) => !!p.k)!;
    s = { ...s, guards: { [D]: { [post.k]: s.people[0].id } } };
    const p = part({ id: 'p1', title: 'Φρουρά', src: { k: 'svc', ids: [post.block] }, fmt: '{3}' });
    s = hkai(s, { parts: [p] });
    expect(hkOwnLines(s, D)).toEqual(['ΦΡΟΥΡΑ: ' + s.people[0].last.toUpperCase()]);
    expect(hkOwnLines(hkai(s, { parts: [{ ...p, src: { k: 'svc', ids: ['none'] } }] }), D)).toEqual([]);
  });
  it('a text: the words are filled; an empty text writes nothing; the order is the order of the list; off writes nothing', () => {
    const t1 = part({ id: 'p1', title: 'Α', src: { k: 'text', text: 'ΜΕΡΑ {dateShort}' } });
    const t2 = part({ id: 'p2', title: 'Β', src: { k: 'text', text: 'ΔΕΥΤΕΡΟ' } });
    const t3 = part({ id: 'p3', title: 'Γ', src: { k: 'text', text: '' } });
    const s = hkai(fakeState(3), { parts: [t2, t1, t3] });
    expect(hkOwnLines(s, D)).toEqual(['Β: ΔΕΥΤΕΡΟ', 'Α: ΜΕΡΑ 17/10/26']);
    expect(hkOwnLines(hkai(s, { parts: [t2, { ...t1, on: false }] }), D)).toEqual(['Β: ΔΕΥΤΕΡΟ']);
    expect(hkOwnLine(s, D, { ...t2, title: '' })).toBe('ΔΕΥΤΕΡΟ');
  });
});

describe('the text picture of the back page', () => {
  it('has the built-in parts in paper order, the own parts that are on right after «6. ΛΟΙΠΑ» (their cell); closed sections are out', () => {
    const own = part({ id: 'p1', title: 'Δική μου', src: { k: 'text', text: 'ΚΕΙΜΕΝΟ' } });
    const s = hkai(withOfficer(), { parts: [own, { ...own, id: 'p2', on: false }], off: ['veh'] });
    const pic = backPicture(s, D);
    const ids = pic.map((x) => x.id);
    expect(ids.slice(0, 8)).toEqual(['egr', 'dia', 'pun', 'req', 'loi', 'p1', 'off', 'nco']);
    expect(ids).not.toContain('veh');
    expect(ids).not.toContain('lv');
    expect(pic.find((x) => x.id === 'p1')!.own).toBe(true);
    expect(ids).not.toContain('p2');
    expect(pic.find((x) => x.id === 'off')!.lines).toEqual(['ΙΛΧΟΣ ΥΠΟΘΕΤΙΚΟΣ ΓΙΑΝΝΗΣ']);
    expect(pic.find((x) => x.id === 'p1')!.lines).toEqual(['ΔΙΚΗ ΜΟΥ: ΚΕΙΜΕΝΟ']);
  });
});
