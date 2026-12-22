// Ημερήσια Διαταγή, gap B2: officers' ΔΙΑΓΡΑΦΕΣ / ΠΟΙΝΕΣ, the title of the officer of the week by unit kind, Δ/Ν from an earlier order.
import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { hdAuto, hdTags, hdGaps, hdPageHtml, hdDnSource } from '../src/core/forms/hd';
import { weekOfficer } from '../src/core/model/unit';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { builtinTemplate } from '../src/main/hdDocx';
import { dnPrevWords } from '../src/renderer/widgets/hd/model/view';
import { fakeState } from './fixtures';

const D = '2026-11-04';
const withCadre = () => {
  const s = fakeState(4);
  s.cadreList = [
    {
      id: 'c1',
      rank: 'ΛΧΙΑΣ',
      last: 'ΔΟΚΙΜΑΣΤΙΚΟΣ',
      first: 'ΕΨΙΛΟΝ',
      active: true,
      outOn: D,
      outWhy: 'μετάθεση',
      outTo: '2ο ΤΑΓΜΑ',
    },
    { id: 'c2', rank: 'ΥΠΛΓΟΣ', last: 'ΤΙΜΩΡΗΜΕΝΟΣ', first: 'ΒΗΤΑ', active: true },
    { id: 'c3', rank: 'ΙΛΧΟΣ', last: 'ΜΕΤΑΚΙΝΟΥΜΕΝΟΣ', first: 'ΓΑΜΑ', active: false, outOn: D },
  ] as never;
  s.cadreAbs = [{ id: 'a1', cid: 'c2', kind: 'tim', from: D, to: D }] as never;
  return s;
};

describe('officers: ΔΙΑΓΡΑΦΕΣ and ΠΟΙΝΕΣ', () => {
  it('fills both from the cadre data and leaves ΕΓΓΡΑΦΕΣ empty', () => {
    const a = hdAuto(withCadre(), D);
    expect(a.ax[1]).toEqual(['1. ΙΛΧΟΣ ΜΕΤΑΚΙΝΟΥΜΕΝΟΣ ΓΑΜΑ.']);
    // the sergeant is below Ανθυπασπιστής: his line goes with the οπλίτες
    expect(a.op[1]).toContain('1. ΛΧΙΑΣ ΔΟΚΙΜΑΣΤΙΚΟΣ ΕΨΙΛΟΝ: ΜΕΤΑΘΕΣΗ: 2ο ΤΑΓΜΑ.');
    expect(a.ax[3]).toHaveLength(1);
    expect(a.ax[3][0]).toMatch(/^1\. ΥΠΛΓΟΣ ΤΙΜΩΡΗΜΕΝΟΣ ΒΗΤΑ: /);
    expect(a.ax[0]).toEqual([]);
  });
  it('another day stays empty (byte-identical to before)', () => {
    const a = hdAuto(withCadre(), '2026-11-05');
    expect([a.ax[0], a.ax[1], a.ax[3]]).toEqual([[], [], []]);
  });
});

describe('ranks below Ανθυπασπιστής are οπλίτες (Michael 22/12)', () => {
  const member = (id: string, rank: string, extra: object = {}) => ({
    id,
    rank,
    last: 'ΔΟΚΙΜΗ' + id,
    first: 'ΑΛΦΑ',
    active: true,
    ...extra,
  });
  it('splits the cadre lines: ΔΕΑ and Ανθυπασπιστής stay with the officers, sergeants lead the οπλίτες', () => {
    const s = fakeState(4);
    s.cadreList = [
      member('c1', 'ΑΝΘΣΤΗΣ', { outOn: D }),
      member('c2', 'ΔΕΑ', { outOn: D }),
      member('c3', 'ΑΛΧΙΑΣ', { outOn: D }),
      member('c4', 'ΔΝΕΑΣ', { outOn: D }),
    ] as never;
    Object.assign(s.people[0], { active: false, outOn: D });
    const a = hdAuto(s, D);
    expect(a.ax[1].map((x) => x.replace(/^\d+\. (\S+) .*/, '$1')).sort()).toEqual(['ΑΝΘΣΤΗΣ', 'ΔΕΑ']);
    expect(a.op[1].map((x) => x.slice(0, 2))).toEqual(['1.', '2.', '3.']);
    expect(a.op[1][0]).toContain('ΑΛΧΙΑΣ');
    expect(a.op[1][1]).toContain('ΔΝΕΑΣ');
  });
  it('a sergeant penalty comes before the soldier penalties, in one numbering', () => {
    const s = fakeState(4);
    s.cadreList = [member('c1', 'ΛΧΙΑΣ')] as never;
    s.cadreAbs = [{ id: 'a1', cid: 'c1', kind: 'tim', from: D, to: D }] as never;
    s.statuses = [{ id: 'p1', pid: s.people[0].id, type: 'PUN', from: D, to: D, kind: 'Κράτηση', days: 2 }] as never;
    const a = hdAuto(s, D);
    expect(a.ax[3]).toEqual([]);
    expect(a.op[3]).toHaveLength(2);
    expect(a.op[3][0]).toMatch(/^1\. ΛΧΙΑΣ /);
    expect(a.op[3][1]).toMatch(/^2\. /);
  });
});

describe('title of the officer of the week', () => {
  it('follows the unit kind', () => {
    expect(weekOfficer({ unitKind: 'ili' })).toBe('ΙΛΧΟΣ ΕΒΔΟΜΑΔΟΣ');
    expect(weekOfficer({})).toBe('ΙΛΧΟΣ ΕΒΔΟΜΑΔΟΣ');
    expect(weekOfficer({ unitKind: 'lochos' })).toBe('ΛΓΟΣ ΕΒΔΟΜΑΔΟΣ');
    expect(weekOfficer({ unitKind: 'pyr' })).toBe('ΛΓΟΣ ΕΒΔΟΜΑΔΟΣ');
  });
  it('page, gaps and the built-in Word use it; the tag stays {ΙΛΧΟΣ}', async () => {
    const s = fakeState(3);
    const t = hdTags(s.settings, D, hdAuto(s, D), []);
    expect(hdPageHtml(t, 12)).toContain('ΙΛΧΟΣ ΕΒΔΟΜΑΔΟΣ');
    const html = hdPageHtml(t, 12, null, 'ΛΓΟΣ ΕΒΔΟΜΑΔΟΣ');
    expect(html).toContain('ΛΓΟΣ ΕΒΔΟΜΑΔΟΣ');
    expect(html).not.toContain('ΙΛΧΟΣ ΕΒΔΟΜΑΔΟΣ');
    expect(hdGaps({ aydm: 'x', dn: 'x', ilxos: '' }, 'ΛΓΟΣ ΕΒΔΟΜΑΔΟΣ')).toEqual(['ΛΓΟΣ ΕΒΔΟΜΑΔΟΣ']);
    expect(hdGaps({ aydm: 'x', dn: 'x', ilxos: '' })).toEqual(['ΙΛΧΟΣ ΕΒΔΟΜΑΔΟΣ']);
    const xml = async (w?: string) =>
      await (await JSZip.loadAsync(await builtinTemplate(false, false, w))).file('word/document.xml')!.async('string');
    const lg = await xml('ΛΓΟΣ ΕΒΔΟΜΑΔΟΣ');
    expect(lg).toContain('ΛΓΟΣ ΕΒΔΟΜΑΔΟΣ');
    expect(lg).toContain('{ΙΛΧΟΣ}');
    expect(await xml()).toContain('ΙΛΧΟΣ ΕΒΔΟΜΑΔΟΣ');
  });
});

describe('Δ/Ν from the newest earlier order', () => {
  const prevDoc = {
    aydm: '',
    dn: 'ΠΑΛΙΟΣ Δ/Ν',
    ilxos: '',
    ax: [[], [], [], [], []],
    op: [[], [], [], [], []],
    t2: '',
    t3: '',
  };
  it('proposes it and says where it came from', () => {
    const s = fakeState(3);
    s.hd = { '2026-11-02': { ...prevDoc, dn: 'ΠΙΟ ΠΑΛΙΟΣ' }, '2026-11-03': prevDoc } as never;
    expect(hdAuto(s, D).dn).toBe('ΠΑΛΙΟΣ Δ/Ν');
    const src = hdDnSource(s, D);
    expect([src.dn, src.dnFrom]).toEqual(['prev', '2026-11-03']);
    expect(dnPrevWords('2026-11-03', '2026-11-04')).toBe('χθες');
    expect(dnPrevWords('2026-11-02', '2026-11-04')).toBe('02/11');
  });
  it('the duty officers of the day win; nothing earlier = none', () => {
    const s = fakeState(3);
    expect([hdAuto(s, D).dn, hdDnSource(s, D).dn]).toEqual(['', 'none']);
    s.hd = { '2026-11-03': prevDoc } as never;
    s.hkaiManual = { [D]: { text: { off: 'ΝΕΟΣ' } } } as never;
    expect([hdAuto(s, D).dn, hdDnSource(s, D).dn]).toEqual(['ΝΕΟΣ', 'roster']);
  });
});

describe('a soldier with rank ΔΕΑ is not an οπλίτης (Michael 22/12, ΠΔ 130/1984 art. 7)', () => {
  const withDea = () => {
    const s = fakeState(4);
    Object.assign(s.people[0], { rank: 'ΔΕΑ', inOn: D });
    Object.assign(s.people[1], { inOn: D });
    s.statuses = [0, 1].map((i) => ({ id: 'l' + i, pid: s.people[i].id, type: 'LEAVE', from: D, to: D })) as never;
    s.hkaiManual = { [D]: { text: { egr: 'ΕΛΕΥΘΕΡΟ ΚΕΙΜΕΝΟ' } } } as never;
    return s;
  };
  it('his changes go with the officers, the free text stays with the οπλίτες', () => {
    const s = withDea();
    const a = hdAuto(s, D);
    const dea = s.people[0].last;
    expect(a.ax[0].join()).toContain(dea);
    expect(a.ax[2].join()).toContain(dea);
    expect(a.ax[0]).toHaveLength(1);
    expect([a.op[0].join(), a.op[2].join()].join()).not.toContain(dea);
    expect(a.op[0].join()).toContain('ΕΛΕΥΘΕΡΟ ΚΕΙΜΕΝΟ');
    expect(a.op[2]).toHaveLength(1);
  });
  it('the ΗΚΑΙ counts him in the row ΔΕΑ, not with the Στρατιώτες', () => {
    const s = fakeState(4);
    const before = hkaiCounts(s, D);
    s.people[1].rank = 'ΔΕΑ';
    const after = hkaiCounts(s, D);
    expect(after.rank['ΔΕΑ'].n).toBe(before.rank['ΔΕΑ'].n + 1);
    expect(after.rank['Στρατιώτες'].n).toBe(before.rank['Στρατιώτες'].n - 1);
  });
});

describe('Excel writer', () => {
  it('writes the title of the unit kind', async () => {
    const { hdBook } = await import('../src/main/excel');
    const { renderBook } = await import('../src/main/print');
    const { HD_SECTIONS } = await import('../src/core/forms/hd');
    const text = async (kind?: 'lochos') => {
      const s = fakeState(3);
      if (kind) s.settings.unitKind = kind;
      const r = await hdBook(s, D, hdTags(s.settings, D, hdAuto(s, D), []), HD_SECTIONS);
      return (await renderBook(r.data, { file: r.name })).sheets[0].html.replace(/<[^>]+>/g, ' ');
    };
    expect(await text()).toContain('ΙΛΧΟΣ ΕΒΔΟΜΑΔΟΣ');
    const lo = await text('lochos');
    expect(lo).toContain('ΛΓΟΣ ΕΒΔΟΜΑΔΟΣ');
    expect(lo).not.toContain('ΙΛΧΟΣ ΕΒΔΟΜΑΔΟΣ');
  });
});
