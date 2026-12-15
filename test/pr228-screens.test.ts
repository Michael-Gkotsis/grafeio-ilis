// biome-ignore-all format: dense test code, one line per check
// PR 2.28 (P-004, P-019, P-229, P-163 a, P-265 a): Στελέχη brings the cadre from Excel, the files page order and the questions.
import { createElement } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CadreScreen } from '../src/renderer/pages/cadre';
import { RankAsk } from '../src/renderer/pages/settings/ui/sections/RankAsk';
import { sheetPlan } from '../src/renderer/pages/settings/model/sheetPlan';
import { UnlinkDialog } from '../src/renderer/pages/settings/ui/sections/UnlinkDialog';
import { NewNameDialog } from '../src/renderer/pages/settings/ui/sections/NewNameDialog';
import { orderedKinds, newSheetFile, unlinkText } from '../src/renderer/pages/settings/model/sourcesView';
import { searchSettings } from '../src/renderer/pages/settings/model/settingsIndex';
import { paletteActions } from '../src/renderer/app/paletteActions';
import { KINDS } from '../src/shared/sources';
import { DEFAULT_SETTINGS } from '../src/core/model/settings';
import * as H from './support/screens-harness';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

let world: H.World;
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
});
const emptyCadre = (): H.World => {
  const state = { ...world.state, cadreList: [] };
  return { ...world, state, store: { ...world.store, state } };
};

describe('Στελέχη', () => {
  it('η άδεια σελίδα έχει στη μέση «Φέρε τα στελέχη από Excel…» και «+ Νέο στέλεχος»', () => {
    const html = H.renderIn(emptyCadre(), 'cadre', {}, createElement(CadreScreen));
    expect(html).toContain('cadre-empty__acts');
    expect(html).toContain('Φέρε τα στελέχη από Excel…');
    expect(html).toContain('+ Νέο στέλεχος');
  });
  it('με στελέχη η σελίδα έχει τη γραμμή στο μενού «Περισσότερα», όχι τα δύο κουμπιά στη μέση', () => {
    const html = H.renderIn(world, 'cadre', {}, createElement(CadreScreen));
    expect(html).not.toContain('cadre-empty__acts');
  });
  it('η αναζήτηση ρυθμίσεων και το Ctrl+K βρίσκουν «στελέχη excel»', () => {
    expect(searchSettings('στελέχη excel').length).toBeGreaterThan(0);
    const calls: unknown[][] = [];
    const acts = paletteActions({ nav: { go: (...a: unknown[]) => calls.push(a) } as never, state: world.state, today: H.TODAY, tomorrow: H.TOMORROW, usb() {} });
    const a = acts.find((x) => x.t === 'Φέρε τα στελέχη από Excel…');
    expect(a).toBeTruthy();
    a!.fn();
    expect(calls[0]).toEqual(['templates', { tab: 'files', srcGo: 'cadres' }]);
  });
});

describe('Αρχεία Excel', () => {
  it('το αρχείο των στελεχών έρχεται δεύτερο, κοντά στο Δυναμολόγιο', () => {
    const order = orderedKinds(KINDS);
    expect(order.slice(0, 3)).toEqual(['people', 'cadres', 'cadreAbs']);
    expect(order.length).toBe(KINDS.length);
  });
  it('το ✕ ρωτά πριν: το αρχείο δεν αλλάζει', () => {
    expect(unlinkText('cadres', 'C:\\x\\ΣΤΕΛΕΧΗ.xlsx')).toMatch(/ΣΤΕΛΕΧΗ\.xlsx.*Το αρχείο δεν αλλάζει/);
    const html = H.renderIn(world, 'templates', {}, createElement(UnlinkDialog, { list: 'cadres', file: 'a/ΣΤΕΛΕΧΗ.xlsx', onClose() {}, onGo() {} }));
    expect(html).toContain('Αφαίρεση');
    expect(html).toContain('Άκυρο');
  });
  it('«Νέος μήνας»: το παράθυρο λέει «Νέο φύλλο» όταν μπαίνει φύλλο στο ίδιο αρχείο', () => {
    const b = { file: 'C:\\x\\ΕΛΕΓΧΟΣ.xlsx', sheet: 'ΝΟΕΜΒΡΙΟΣ', header: 1, cols: {}, write: true } as never;
    expect(newSheetFile('duties', b)).toBe('ΕΛΕΓΧΟΣ.xlsx');
    expect(newSheetFile('duties', undefined)).toBeNull();
    expect(newSheetFile('people', b)).toBeNull();
    const props = { kind: 'duties' as const, st: DEFAULT_SETTINGS, onClose() {}, onGo() {} };
    const sheet = H.renderIn(world, 'templates', {}, createElement(NewNameDialog, { ...props, sheetIn: 'ΕΛΕΓΧΟΣ.xlsx' }));
    expect(sheet).toContain('Νέο φύλλο: ');
    expect(sheet).not.toContain('Νέο αρχείο');
    expect(sheet).not.toContain('nf-name');
    const file = H.renderIn(world, 'templates', {}, createElement(NewNameDialog, props));
    expect(file).toContain('Νέο αρχείο: ');
  });
  it('η αναζήτηση βρίσκει τον νέο μήνα', () => {
    expect(searchSettings('νέος μήνας').length).toBeGreaterThan(0);
  });
});

describe('Στελέχη από Excel: άγνωστος βαθμός', () => {
  const sheet = { name: 'ΣΤΕΛΕΧΗ', rows: [['ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ'], ['ΜΥ', 'ΒΑΚΗΣ', 'ΑΛΕΞΗΣ'], ['ΥΠΛΧΟΣ', 'ΡΑΛΛΗΣ', 'ΠΑΥΛΟΣ']] };
  const b = { file: 'x.xlsx', sheet: 'ΣΤΕΛΕΧΗ', header: 0, cols: { rank: 0, last: 1, first: 2 }, write: true, scope: 'active' } as never;
  const plan = (rankRows?: Record<string, string>) =>
    sheetPlan('cadres', sheet as never, { b, state: { ...world.state, cadreList: [] }, choices: {}, month: '2026-12', today: H.TODAY, bookName: 'x.xlsx', synced: [], meta: { keys: [], base: {} }, del: true, rankRows });
  it('το κουμπί μένει κλειστό ώσπου να διαλεχτεί γραμμή ΗΚΑΙ', () => {
    const r = plan()!;
    expect(r.blocked).toContain('«ΜΥ»');
    expect(r.askRanks).toEqual([{ rank: 'ΜΥ', who: ['ΜΥ ΒΑΚΗΣ ΑΛΕΞΗΣ'] }]);
    expect(r.rowChoices).toContain('Λοχίες');
  });
  it('με απάντηση ανοίγει και η εντολή έχει τη γραμμή και το rankRows', () => {
    const r = plan({ ΜΥ: 'ΔΕΑ' })!;
    expect(r.blocked).toBeUndefined();
    expect(r.cmd).toMatchObject({ t: 'importCadres', rankRows: { ΜΥ: 'ΔΕΑ' } });
    expect((r.cmd as { adds: { hk: string; last: string }[] }).adds.map((a) => [a.last, a.hk])).toEqual([['ΒΑΚΗΣ', 'ΔΕΑ'], ['ΡΑΛΛΗΣ', 'Ανθυπίλαρχοι-Ανθλγοι']]);
  });
  it('το παράθυρο δείχνει την ερώτηση', () => {
    const html = H.renderIn(world, 'templates', {}, createElement(RankAsk, { ranks: [{ rank: 'ΜΥ', who: ['ΜΥ ΒΑΚΗΣ ΑΛΕΞΗΣ'] }], rows: ['Λοχίες', 'ΔΕΑ'], chosen: {}, onChoose() {} }));
    expect(html).toContain('Βαθμός που η εφαρμογή δεν ξέρει');
    expect(html).toContain('— διάλεξε γραμμή');
  });
});
