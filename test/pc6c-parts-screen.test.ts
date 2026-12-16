// PC.6c (Michael 15/12, mockup C14): the tabs «Πίσω σελίδα» and «Μπροστά σελίδα» of «ΗΚΑΙ › Στήσιμο» are lists of parts.
//
// Purpose: the rows in paper order, a switch runs ONE `setSettings` of `hkai`, the panel of «ΑΞΙΩΜΑΤΙΚΟΙ ΥΠΗΡΕΣΙΑΣ» saves `offFmt`,
//   «+ Νέα ενότητα…» adds an own part, ▲ ▼ and «Διαγραφή» of an own part, the front list. Made-up data only.
// Does NOT: count or write the paper (test/pc6c-parts-core.test.ts, test/pc6c-parts-paper.test.ts).
// Covering: src/renderer/pages/hkai/ui/setup/{BackTab,FrontTab,PartRow,PartPanel,OffPanel,FmtField}.tsx, model/{partsEdit,useBackEdit}.ts.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import { HkaiScreen } from '../src/renderer/pages/hkai';
import {
  dropPart,
  movePart,
  newPart,
  newPartId,
  partProblem,
  putPart,
} from '../src/renderer/pages/hkai/model/partsEdit';
import { apply, type Command } from '../src/shared/commands';
import type { HkPart } from '../src/shared/domain';
import * as H from './support/screens-harness';
import { startSession, type Session } from './support/probe';
import { textOfHtml } from './support/html';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

let world: H.World;
let session: Session | null = null;
const cmds: Command[] = [];
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
});
afterEach(() => {
  session?.stop();
  session = null;
  cmds.length = 0;
});

const A: HkPart = { id: 'p1', title: 'Πρώτη', src: { k: 'text', text: 'ΑΛΦΑ' } };
const B: HkPart = { id: 'p2', title: 'Δεύτερη', src: { k: 'text', text: 'ΒΗΤΑ' } };
const withParts = (parts: HkPart[]): H.World => {
  const state = apply(
    world.state,
    { t: 'setSettings', settings: { hkai: { parts } }, text: 'x' },
    { today: H.TODAY, newId: () => 'z1' },
  ).state;
  return {
    ...world,
    state,
    store: {
      ...world.store,
      state,
      run: (async (c: Command) => {
        cmds.push(c);
        return null;
      }) as never,
    },
  };
};
const open = (w: H.World, hkset: string) => {
  session = startSession(() => H.renderIn(w, 'hkai', { hkset }, createElement(HkaiScreen as ComponentType<object>)));
  session.render();
  return session;
};
const text = (html: string) => textOfHtml(html);
const hkaiOf = (c: Command | undefined) =>
  (c as unknown as { settings: { hkai: Record<string, unknown> } }).settings.hkai;
const flip = (checked: boolean) => ({ prop: 'onChange', event: { target: { checked } } as never });

describe('the list «Πίσω σελίδα»', () => {
  it('has a row for each part of the paper in paper order, «Πάντα» for the legal parts, the picture and «+ Νέα ενότητα…»', () => {
    const t = text(open(withParts([]), 'back').render());
    const at = [
      '1. ΕΓΓΡΑΦΕΣ',
      '2. ΔΙΑΓΡΑΦΕΣ',
      '3. ΑΔΕΙΕΣ',
      '4. ΠΟΙΝΕΣ',
      '5. ΑΙΤΗΣΕΙΣ',
      '6. ΛΟΙΠΑ',
      'ΑΞΙΩΜΑΤΙΚΟΙ ΥΠΗΡΕΣΙΑΣ',
      'ΥΠΑΞΙΩΜΑΤΙΚΟΙ',
      'ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ',
      'ΑΤΥΧΗΜΑΤΑ',
      'ΧΟΡΗΓΟΥΜΕΝΕΣ ΦΡΟΥΡΕΣ',
    ].map((x) => t.indexOf(x, t.indexOf('Ενότητες της ΗΚΑΙ')));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(t).toContain('Ενότητες της ΗΚΑΙ');
    expect(t).toContain('Πάντα');
    expect(t).toContain('+ Νέα ενότητα…');
    expect(t).toContain('ΠΙΣΩ ΣΕΛΙΔΑ');
    expect(t).not.toContain('Προβλέπονται από τη σύνθεση');
  });
  it('a switch runs ONE setSettings of hkai (the section goes into `off`)', () => {
    const s = open(withParts([]), 'back');
    s.press('ΑΤΥΧΗΜΑΤΑ', flip(false));
    expect(cmds).toHaveLength(1);
    expect(cmds[0]).toMatchObject({ t: 'setSettings' });
    expect(hkaiOf(cmds[0]).off).toContain('acc');
  });
  it('«Άλλαξε» of ΑΞΙΩΜΑΤΙΚΟΙ ΥΠΗΡΕΣΙΑΣ opens the format; «Αποθήκευση» saves `offFmt` in one command', () => {
    const s = open(withParts([]), 'back');
    s.press('Άλλαξε', { index: 6 });
    const t = text(s.render());
    expect(t).toContain('Η γραμμή γράφει');
    expect(t).toContain('Αν κανείς δεν έχει την υπηρεσία');
    expect(t).toContain('Παράδειγμα: ΛΓΟΣ (ΠΖ) ΑΛΦΑ ΑΝΤΩΝΙΟΣ');
    s.type('{3} {4}', 0);
    s.render();
    s.press('Αποθήκευση');
    expect(cmds).toHaveLength(1);
    expect(hkaiOf(cmds[0]).offFmt).toEqual({ fmt: '{3} {4}' });
  });
  it('«Μία γραμμή για κάθε υπηρεσία στελέχους»: tick a service, «Αποθήκευση» saves `offFmt.svc`; no cadre service = the note', () => {
    const none = open(withParts([]), 'back');
    none.press('Άλλαξε', { index: 6 });
    expect(text(none.render())).toContain('Δεν έχεις υπηρεσίες στελεχών.');
    none.stop();
    const svc = { id: 'aydm', name: 'ΑΥΔΜ', short: 'Α', perDay: 1, h24: true, hkCol: '' };
    const w = withParts([]);
    const state = {
      ...w.state,
      settings: {
        ...w.state.settings,
        cadreDuty: {
          groups: [{ id: 'g1', name: 'Στελέχη', services: [svc] }],
          limits: { off: { base: 3, extra: 1 }, nco: { base: 4, extra: 1 } },
          rest: 1,
          carry: true,
          fairHol: true,
        },
      },
    };
    const s = open({ ...w, state, store: { ...w.store, state } }, 'back');
    s.press('Άλλαξε', { index: 6 });
    s.render();
    s.press('Μία γραμμή για κάθε υπηρεσία στελέχους');
    expect(text(s.render())).toContain('ΑΥΔΜ');
    s.press('ΑΥΔΜ', flip(true));
    s.render();
    s.press('Αποθήκευση');
    expect(cmds).toHaveLength(1);
    expect(hkaiOf(cmds[0]).offFmt).toEqual({ svc: ['aydm'] });
  });
  it('«+ Νέα ενότητα…» offers the three sources; one adds an own part (ONE command, no `parts` key before)', () => {
    const s = open(withParts([]), 'back');
    s.press('+ Νέα ενότητα…');
    const t = text(s.render());
    expect(t).toContain('Άτομα σε κατάσταση της ΗΚΑΙ');
    expect(t).toContain('Λίστα υπηρεσίας της μέρας');
    expect(t).toContain('Κείμενο με τιμές «{{»');
    s.press('Κείμενο με τιμές «{{»');
    expect(cmds).toHaveLength(1);
    expect(hkaiOf(cmds[0]).parts).toEqual([{ id: 'p1', title: 'ΝΕΑ ΕΝΟΤΗΤΑ', src: { k: 'text', text: '' } }]);
  });
  it('own parts follow the paper rows; ▲ ▼ move them (one command), «Διαγραφή» takes one out and the last one leaves no `parts` key', () => {
    const s = open(withParts([A, B]), 'back');
    const t = text(s.render());
    expect(t.indexOf('Πρώτη')).toBeGreaterThan(t.indexOf('ΧΟΡΗΓΟΥΜΕΝΕΣ ΦΡΟΥΡΕΣ'));
    expect(t).toContain('Κείμενο με τιμές');
    s.press('Κάτω', { index: 0 });
    expect((hkaiOf(cmds[0]).parts as HkPart[]).map((p) => p.id)).toEqual(['p2', 'p1']);
    s.press('Άλλαξε', { index: 11 });
    expect(text(s.render())).toContain('Διαγραφή');
    s.press('Διαγραφή');
    expect((hkaiOf(cmds[1]).parts as HkPart[]).map((p) => p.id)).toEqual(['p2']);
  });
  it('a switch of an own part writes `on: false`', () => {
    const s = open(withParts([A]), 'back');
    s.press('Πρώτη', flip(false));
    expect((hkaiOf(cmds[0]).parts as HkPart[])[0]).toMatchObject({ id: 'p1', on: false });
  });
});

describe('the list «Μπροστά σελίδα»', () => {
  it('has the four rows; «Προβλέπονται» has a switch; «Υπογραφές» links to the signatures of the ΗΚΑΙ', () => {
    const s = open(withParts([]), 'front');
    const t = text(s.render());
    for (const x of ['Επικεφαλίδα', 'Τίτλος και ημερομηνία', 'Προβλέπονται από τη σύνθεση', 'Υπογραφές'])
      expect(t).toContain(x);
    s.press('Προβλέπονται από τη σύνθεση', flip(false));
    expect(hkaiOf(cmds[0]).off).toContain('prov');
    s.press('Άλλαξε', { index: 3 });
    expect(text(s.render())).toContain('Άνοιξε τις υπογραφές της ΗΚΑΙ');
  });
});

describe('the pure changes of the list', () => {
  it('ids, order, put and drop', () => {
    expect(newPartId([])).toBe('p1');
    expect(newPartId([A, B])).toBe('p3');
    expect(newPartId([B])).toBe('p1');
    expect(movePart([A, B], 'p1', 1).map((p) => p.id)).toEqual(['p2', 'p1']);
    expect(movePart([A, B], 'p1', -1)).toEqual([A, B]);
    expect(dropPart([A, B], 'p1')).toEqual([B]);
    expect(putPart([A], B)).toEqual([A, B]);
    expect(putPart([A, B], { ...A, title: 'Ν' })[0].title).toBe('Ν');
  });
  it('a new part of each kind, and what stops a save', () => {
    const st = world.state.settings;
    expect(newPart([], st, 'state').src.k).toBe('state');
    expect(partProblem(newPart([], st, 'svc'), 0, false)).toMatch(/υπηρεσία/);
    expect(partProblem({ ...A, title: 'x'.repeat(61) }, 0, false)).toMatch(/τίτλος/i);
    expect(partProblem(A, 12, true)).toMatch(/12/);
    expect(partProblem(A, 1, false)).toBeNull();
  });
});
