// Φύλακας απόδοσης (review απόδοσης 18/10): ρεαλιστικά δεδομένα (180 άτομα, 2 μήνες υπηρεσιών, άδειες, ιατρικά, ποινές,
// εξοδούχοι, όπλα) και όρια πολύ πάνω από τους σημερινούς χρόνους (×20 και πάνω), ώστε να πιάνει μόνο πραγματική
// χειροτέρευση (π.χ. βρόχος μέσα σε βρόχο) και όχι ένα αργό μηχάνημα. Λεπτομέρειες: npm run bench:full, npm run bench:ui.
import { describe, it, expect, vi } from 'vitest';
import { createElement } from 'react';
import fs from 'fs';
import path from 'path';
import { apply } from '../src/shared/commands';
import { addDays } from '../src/shared/dates';
import { dutyStats, fillDay, hkaiCounts, strengthOf, activePeople, outBlock } from '../src/shared/rules';
import { preflight } from '../src/shared/preflight';
import { returnsOn } from '../src/shared/returns';
import { fillFroura, fillHkai, fillOuts } from '../src/main/exports';
import { buildTemplate, fillReport } from '../src/main/reports';
import { PRINT_DEFAULT, renderBook } from '../src/main/print';
import { PRESETS, defaultPick, withBuilt } from '../src/shared/reports';
import { benchState } from '../bench/state';
import { autoFill, dutySheet, monthCheck } from '../src/shared/cadreDuty';
import { registry } from '../src/core/assets/assets';
import * as H from './support/screens-harness';
import { startSession } from './support/probe';
import { elementOf, loadWorld } from './support/behaviour';
import { VirtualList } from '../src/renderer/ui';
import { WeaponsScreen } from '../src/renderer/screens/weapons';
import { WhoDoes } from '../src/renderer/screens/whodoes';

// Phase 0.4: the VirtualList check renders the screens (it used to grep their source); the file's other tests do not use react.
vi.mock('react', async orig => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async orig => (await import('./support/ssr-shims')).mockReactDom(orig));
// Οπλισμός is TSX now (Phase 6): its elements come from the jsx runtime, so the probe records them there too.
vi.mock('react/jsx-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

const END = '2026-10-16';
const ms = (f: () => unknown) => { const a = performance.now(); f(); return performance.now() - a; };
const ams = async (f: () => Promise<unknown>) => { const a = performance.now(); await f(); return performance.now() - a; };
const T = (n: string) => fs.readFileSync(path.join(__dirname, '..', 'templates', n));

describe('απόδοση με ρεαλιστικά δεδομένα', () => {
  const s = benchState({ n: 180, days: 60, end: END });
  const ctx = { today: END, newId: (() => { let i = 0; return () => 'p' + ++i; })() };
  it('οι εντολές και οι κανόνες των οθονών μένουν γρήγοροι', () => {
    expect(s.statuses.length).toBeGreaterThan(1000);
    expect(ms(() => apply(s, { t: 'autofill', date: addDays(END, 1) }, ctx))).toBeLessThan(200);
    // με όριο υπηρεσιών (#378): ο έλεγχος ΕΠΟΠ/στελέχους μία φορά ανά άτομο, όχι σε κάθε θέση (έλεγχος 25/11: ~16 → ~10 ms)
    expect(ms(() => apply({ ...s, rules: { ...s.rules, dutyMax: 6, dutyMaxPer: 'month' } }, { t: 'autofill', date: addDays(END, 1) }, ctx))).toBeLessThan(200);
    expect(ms(() => apply(s, { t: 'declare', cmd: { type: 'LEAVE', kind: 'Κανονική', pids: [5], from: END, to: addDays(END, 3) } }, ctx))).toBeLessThan(100);
    const outs = activePeople(s).filter(p => !outBlock(s, END, p.id)).slice(0, 60);
    expect(ms(() => apply(s, { t: 'outs', date: END, changes: outs.map(p => ({ pid: p.id, from: null, to: 'OUT' as const })) }, ctx))).toBeLessThan(100);
    expect(ms(() => fillDay(s, addDays(END, 2)))).toBeLessThan(150);
    expect(ms(() => dutyStats({ ...s, guards: { ...s.guards } }))).toBeLessThan(100);
    expect(ms(() => strengthOf({ ...s, statuses: [...s.statuses] }, END))).toBeLessThan(100);
    expect(ms(() => hkaiCounts(s, END))).toBeLessThan(100);
    expect(ms(() => returnsOn(s, END))).toBeLessThan(150);
    expect(ms(() => { for (const k of ['froura', 'hkai', 'outs', 'check'] as const) preflight(k, s, END); })).toBeLessThan(200);
  });
  it('τα έντυπα βγαίνουν γρήγορα (και ξαναβγαίνουν μόνα τους μετά από κάθε αλλαγή)', async () => {
    expect(await ams(() => fillFroura(T('froura.xlsx'), s, END))).toBeLessThan(1500);
    expect(await ams(() => fillHkai(T('hkai.xlsx'), s, END))).toBeLessThan(1500);
    expect(await ams(() => fillOuts(T('exodouxoi.xlsx'), s, END))).toBeLessThan(1500);
  }, 20_000);
  it('Έντυπα: πρότυπο, γέμισμα και εκτύπωση σε 1 σελίδα μένουν γρήγορα', async () => {
    const o = PRESETS.find(p => p.id === 'onomastiki')!.opts;
    const b = await buildTemplate({ ...o, cols: [...o.cols, { f: 'smed', h: 'ΙΑΤΡΙΚΟ', w: 'auto' }, { f: 'phone', h: 'ΤΗΛ', w: 'wide' }] }, 'people');
    const r = withBuilt({ id: 'r', name: 'Α', tpl: 't', kind: 'people', sheet: '', head: 1, cols: [], cells: [], pick: defaultPick(), sort: 'name', day: 'today', out: 'file' }, b, o);
    const ids = s.people.map(p => p.id); let data: Buffer | null = null;
    expect(await ams(async () => { data = (await fillReport(b.data, s, r, ids, END)).data; })).toBeLessThan(1500);
    // η σελιδοποίηση ψάχνει κλίμακα με δεκάδες δοκιμές και προτείνει σελίδες (ως 8): μετρά σελίδες χωρίς να τις φτιάχνει
    expect(await ams(() => renderBook(data!, { file: 'x.xlsx', layout: PRINT_DEFAULT }))).toBeLessThan(1500);
  }, 20_000);
  // έλεγχος 25/11 (Π7): και ό,τι μπήκε 13/11–24/11 (bench/state.ts full): 30 υπηρεσίες ως 10 άτομα/νούμερο, «Μόνο στελέχη», μόνιμα,
  // όριο, 60 στελέχη με πρόγραμμα, 620 εγγραφές μητρώου. Σημερινοί χρόνοι: ~10 ms η καθεμία, η αυτόματη στρατιωτών ~100 θέσεων ~200 ms
  it('νέες λειτουργίες (στελέχη, μητρώο, πολλές υπηρεσίες) μένουν γρήγορες', () => {
    const f = benchState({ n: 180, days: 35, end: END, full: true });
    expect(f.assets!.length).toBeGreaterThan(600); expect(f.cadreDuties!.length).toBeGreaterThan(50);
    expect(ms(() => autoFill(f, addDays(END, 20).slice(0, 7)))).toBeLessThan(300);
    expect(ms(() => dutySheet(f, END.slice(0, 7)))).toBeLessThan(200);
    expect(ms(() => monthCheck(f, END.slice(0, 7)))).toBeLessThan(200);
    expect(ms(() => registry({ ...f, assets: [...f.assets!] }))).toBeLessThan(200);
    expect(ms(() => apply(f, { t: 'autofill', date: addDays(END, 1) }, ctx))).toBeLessThan(4000);
  }, 60_000);
  it('οι μεγάλοι πίνακες δεν στήνουν τις γραμμές εκτός οθόνης', async () => {
    // Οπλισμός ~3 δευτ. → ~0,8 (content-visibility, 18/10) → ~0,2 (VirtualList, 19/10) με 180 άτομα (bench/ui)
    // από 19/10 στήνονται μόνο οι γραμμές που φαίνονται (VirtualList), όπως στο Δυναμολόγιο
    // Έντυπα (22/10): η λίστα «ποιοι μπαίνουν» του βήματος 4 (300 άτομα: ~6.000 κόμβοι → ~2.400)
    // the three tables are rendered through VirtualList (only the visible rows exist); `data-rows` is its row count
    const bw = await loadWorld();
    try {
      const views: [string, () => ReturnType<typeof createElement>][] = [
        ['Οπλισμός', () => createElement(WeaponsScreen as never)],
        ['Ποιος κάνει τι', () => createElement(WhoDoes as never, { date: H.TOMORROW })],
        ['Έντυπα (λίστα «ποιοι μπαίνουν»)', () => elementOf(bw, 'reports-RunDialog')],
      ];
      for (const [name, element] of views) {
        const session = startSession(() => H.renderIn(bw.world, 'home', {}, element()));
        try {
          const out = session.render();
          expect(session.elements().some(r => r.type === VirtualList), name).toBe(true);
          expect(out, name).toMatch(/class="vlist[ "]/);
        } finally { session.stop(); }
      }
    } finally { vi.useRealTimers(); vi.restoreAllMocks(); }
  });
});
