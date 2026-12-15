// @vitest-environment jsdom
// biome-ignore-all lint/suspicious/noExplicitAny: fake props and stores of the screen
// PR 2.21 (Michael 15/12; P-067 P-099 P-126 P-155 P-253 d P-259 b): κάθε ⚠ έχει λέξεις, το banner ξαναμετρά, η ΔΝ με υπηρεσία
// προειδοποιεί στο πάτημα, η έξοδος του ανθρώπου που τελειώνει υπηρεσία ξεκινά όταν τελειώνει.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { makeAllCan, makeByRooms } from '../src/renderer/pages/outs/model/outsActions';
import {
  buttonWarn,
  canLeft,
  endRemark,
  isEndRemark,
  leftOutText,
  pressNotes,
  withEndNotes,
} from '../src/renderer/pages/outs/model/outsPress';
import { OutRow, type OutRowProps } from '../src/renderer/pages/outs/ui/OutRow';
import { outsNext } from '../src/renderer/pages/outs/ui/OutsNext';
import { fakeState } from './fixtures';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const people = fakeState(12).people;

describe('buttonWarn / pressNotes: τα λόγια του ⚠', () => {
  it('«Μένει» δεν προειδοποιεί ποτέ· η έξοδος με λόγο των κανόνων λέει τον λόγο', () => {
    expect(buttonWarn('', { reason: 'Έχει υπηρεσία: Θ1α', noDn: true, nextDuty: null })).toBeNull();
    expect(buttonWarn('OUT', { reason: 'Έχει υπηρεσία: Θ1α', noDn: false, nextDuty: null })).toBe(
      'Δεν βγαίνει έξοδο (Έχει υπηρεσία: Θ1α): θα ζητηθεί επιβεβαίωση',
    );
  });
  it('ΔΝ χωρίς δικαίωμα και ΔΝ με υπηρεσία αύριο έχουν λέξεις· η έξοδος όχι', () => {
    expect(buttonWarn('DN', { reason: null, noDn: true, nextDuty: null })).toMatch(/Δεν έχει δικαίωμα ΔΝ/);
    expect(buttonWarn('DNSK', { reason: null, noDn: true, nextDuty: null })).toMatch(/Δεν έχει δικαίωμα ΔΝ/);
    expect(buttonWarn('DN', { reason: null, noDn: false, nextDuty: 'Θ3α 14:00' })).toMatch(
      /Αύριο έχει υπηρεσία \(Θ3α 14:00\)/,
    );
    expect(buttonWarn('OUT', { reason: null, noDn: true, nextDuty: 'Θ3α 14:00' })).toBeNull();
  });
  it('οι σημειώσεις της γραμμής βγαίνουν στο πάτημα της ΔΝ, όχι πριν', () => {
    expect(pressNotes({ value: undefined, reason: null, noDn: true, nextDuty: 'Θ3α' })).toEqual([]);
    const n = pressNotes({ value: 'DN', reason: null, noDn: true, nextDuty: 'Θ3α 14:00' });
    expect(n.map((x) => x.text)).toEqual(['χωρίς δικαίωμα ΔΝ', 'αύριο υπηρεσία Θ3α 14:00']);
    expect(n.every((x) => x.tip.length > x.text.length)).toBe(true);
  });
});

describe('OutRow: το ⚠ διαβάζεται και από αναγνώστη οθόνης', () => {
  let root: Root | null = null;
  let host: HTMLElement | null = null;
  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
    root = null;
    host = null;
  });
  const draw = (o: Partial<OutRowProps>) => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    const p = {
      p: people[2],
      unit: 'Ίλη',
      style: {},
      reason: null,
      away: undefined,
      awayTxt: undefined,
      value: undefined,
      changed: false,
      onSet: () => {},
      onOpen: () => {},
      noDn: false,
      sat: true,
      sun: null,
      wkNote: false,
      note: '',
      onNote: () => {},
      ...o,
    } as OutRowProps;
    act(() => {
      root!.render(React.createElement(OutRow, p));
    });
    return host;
  };
  it('κουμπί με ⚠ έχει aria-label με τον λόγο· κουμπί χωρίς ⚠ δεν έχει', () => {
    const h = draw({ noDn: true });
    const dn = [...h.querySelectorAll('button')].find((b) =>
      /^Διανυκτέρευση$/.test(b.textContent!.replace('⚠', '').trim()),
    )!;
    expect(dn.getAttribute('aria-label')).toBe('Διανυκτέρευση: Δεν έχει δικαίωμα ΔΝ: θα ζητηθεί επιβεβαίωση');
    expect(dn.getAttribute('data-tip')).toMatch(/Δεν έχει δικαίωμα ΔΝ/);
    const stay = [...h.querySelectorAll('button')].find((b) => b.textContent === 'Μένει')!;
    expect(stay.getAttribute('aria-label')).toBeNull();
  });
  it('ΔΝ με υπηρεσία αύριο: η προειδοποίηση φαίνεται στη γραμμή μόλις πατηθεί η ΔΝ', () => {
    expect(draw({ value: 'DN', nextDuty: 'Θ3α 14:00' }).textContent).toMatch(/⚠ αύριο υπηρεσία Θ3α 14:00/);
  });
  it('χωρίς πάτημα δεν υπάρχει προειδοποίηση ΔΝ στη γραμμή', () => {
    expect(draw({ nextDuty: 'Θ3α 14:00', noDn: true }).textContent).not.toMatch(/αύριο υπηρεσία/);
  });
});

describe('το banner ξαναμετρά μετά την αποθήκευση (P-067 b)', () => {
  let root: Root | null = null;
  let host: HTMLElement | null = null;
  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
  });
  const banner = (o: Record<string, unknown>) => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    const all = {
      people: people.slice(0, 10),
      cantN: 2,
      reasons: { [people[8].id]: 'Έχει υπηρεσία: Θ1α', [people[9].id]: 'ΕΑΡΒ' },
      aways: new Map(),
      draft: {},
      room: null,
      nChanges: 0,
      autoDay: 'off',
      allCan: () => {},
      ...o,
    } as any;
    act(() => {
      root!.render(outsNext(all));
    });
    return host.textContent || '';
  };
  it('κανείς δεν έχει επιλογή: «8 μπορούν να βγουν, 2 δεν μπορούν» και το κουμπί', () => {
    const t = banner({});
    expect(t).toMatch(/8 μπορούν να βγουν, 2 δεν μπορούν/);
    expect(t).toMatch(/Βγάλε όλους όσοι μπορούν/);
  });
  it('μετά την αποθήκευση ένα μέρος έχει ήδη επιλογή: μετρούν μόνο όσοι μένουν', () => {
    const draft = Object.fromEntries(people.slice(0, 6).map((p) => [p.id, 'OUT']));
    const t = banner({ draft });
    expect(t).toMatch(/2 ακόμα μπορούν να βγουν \(6 έχουν ήδη επιλογή\), 2 δεν μπορούν/);
  });
  it('όλοι έχουν επιλογή: λέει ότι τελείωσαν και δεν δείχνει «Βγάλε όλους»', () => {
    const draft = Object.fromEntries(people.slice(0, 8).map((p) => [p.id, 'OUT']));
    const t = banner({ draft });
    expect(t).toMatch(/Όλοι όσοι μπορούν έχουν ήδη επιλογή/);
    expect(t).not.toMatch(/Βγάλε όλους/);
  });
  it('canLeft σέβεται θάλαμο, λόγους και άδειες', () => {
    const ps = people.slice(0, 8);
    expect(
      canLeft(ps, { [ps[0].id]: 'x' }, new Map([[ps[1].id, {} as any]]), { [ps[2].id]: 'OUT' }, null).map((p) => p.id),
    ).toEqual(ps.slice(3).map((p) => p.id));
    expect(canLeft(ps, {}, new Map(), {}, 1).every((p) => p.room === 1)).toBe(true);
  });
});

describe('Q6: η έξοδος ξεκινά όταν τελειώνει η υπηρεσία (σημείωση «Βγαίνει ΩΩ:ΛΛ»)', () => {
  it('endRemark / isEndRemark· η σημείωση του χρήστη δεν πειράζεται και δεν είναι «τέλος υπηρεσίας»', () => {
    expect(endRemark(13 * 60)).toBe('Βγαίνει 13:00 (τέλος υπηρεσίας)');
    expect(isEndRemark('Βγαίνει 13:00 (τέλος υπηρεσίας)')).toBe(true);
    expect(isEndRemark('δικό μου')).toBe(false);
    expect(isEndRemark(undefined)).toBe(false);
  });
  it('withEndNotes βάζει σημείωση μόνο σε όσους τελειώνουν αργότερα και δεν έχουν δική τους· ίδιο αντικείμενο όταν δεν αλλάζει τίποτα', () => {
    const ends = new Map([
      [1, 780],
      [2, 840],
    ]);
    expect(withEndNotes({ 2: 'δικό μου' }, [1, 2, 3], ends)).toEqual({
      1: 'Βγαίνει 13:00 (τέλος υπηρεσίας)',
      2: 'δικό μου',
    });
    const n = { 5: 'x' };
    expect(withEndNotes(n, [3, 4], ends)).toBe(n);
  });
  it('byRooms βάζει τη σημείωση σε όποιον έχει υπηρεσία που τελειώνει μετά την ώρα εξόδου (αργία: έξοδος 09:00)', async () => {
    const { apply } = await import('../src/core/commands');
    const { dutyEndsAfterOut } = await import('../src/core/outs/autoOut');
    const { addDays, parseD } = await import('../src/core/lib/dates');
    const D1 = '2026-10-13',
      D2 = addDays(D1, 1);
    const s0 = apply(fakeState(70), { t: 'autofill', date: D1 }, { today: '2026-10-12', newId: () => 'k' }).state;
    const w = parseD(D2).getDay();
    const week = { ...(s0.rules.week || {}) } as Record<number, any>;
    week[w] = { ...(week[w] || { backOut: '22:00', backDn: '06:00', train: true }), out: '09:00' };
    const state = { ...s0, rules: { ...s0.rules, week, outRooms: {} } } as typeof s0;
    const ends = dutyEndsAfterOut(state, D2);
    expect(ends.size).toBeGreaterThan(0);
    let notes: Record<number, string> = {};
    let draft: Record<number, string> = {};
    makeByRooms({
      state,
      date: D2,
      rooms: [1, 2, 3, 4, 5, 6, 7, 8],
      people: state.people.filter((p) => ends.has(p.id)),
      reasons: {},
      aways: new Map(),
      draft,
      setDraft: (v: any) => {
        draft = typeof v === 'function' ? v(draft) : v;
      },
      setNotes: (v: any) => {
        notes = v(notes);
      },
      toast: () => {},
    } as any)();
    expect(Object.keys(draft).length).toBe(ends.size);
    for (const pid of Object.keys(draft).map(Number)) expect(notes[pid]).toBe(endRemark(ends.get(pid)!));
  });
});

describe('P-259 b: μια μέρα του παρελθόντος: «Βγάλε όσους μπορούν» λέει ποιοι έμειναν έξω', () => {
  const run = (date: string, today: string) => {
    const toasts: string[] = [];
    let draft: Record<number, string> = {};
    const reasons = { [people[0].id]: 'Έχει υπηρεσία: Θ1α', [people[1].id]: 'Έχει υπηρεσία: Θ2α' };
    makeAllCan({
      state: { ...fakeState(12), guards: {} },
      date,
      today,
      people: people.slice(0, 6),
      reasons,
      aways: new Map(),
      room: null,
      draft,
      setDraft: (v: any) => {
        draft = v(draft);
      },
      toast: (t: any) => toasts.push(t.text),
    } as any)();
    return { toasts, draft };
  };
  it('παρελθοντική μέρα: toast με τα ονόματα και τον λόγο· οι υπόλοιποι βγαίνουν', () => {
    const { toasts, draft } = run('2026-12-10', '2026-12-15');
    expect(Object.keys(draft)).toHaveLength(4);
    expect(toasts).toHaveLength(1);
    expect(toasts[0]).toMatch(
      /^Δεν βγήκαν 2 που είχαν υπηρεσία ή κατάσταση στις 10\/12: .*\(Έχει υπηρεσία: Θ1α\).*\(Έχει υπηρεσία: Θ2α\)\.$/,
    );
  });
  it('σημερινή μέρα: κανένα toast', () => {
    expect(run('2026-12-15', '2026-12-15').toasts).toEqual([]);
  });
  it('leftOutText: ως 5 ονόματα και «και N ακόμα»', () => {
    const left = people.slice(0, 7).map((p) => ({ p, why: 'Θ1α' }));
    expect(leftOutText('2026-12-10', left)).toMatch(/Δεν βγήκαν 7 .* και 2 ακόμα\.$/);
    expect(leftOutText('2026-12-10', [])).toBe('');
  });
});
