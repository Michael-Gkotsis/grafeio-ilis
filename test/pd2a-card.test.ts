// biome-ignore-all format: dense test code, one line per check
// PD.2a: the card «Λειτουργεί και ως Κέντρο» (rows, words, one command per press) and the switch in the service form.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { blocksOf, type AppState } from '../src/shared/domain';
import * as H from './support/screens-harness';
import { CentreCard } from '../src/renderer/pages/settings/ui/sections/CentreCard';
import { EssoShareField } from '../src/renderer/features/duty-blocks/ui/EssoShareField';
import { initialForm } from '../src/renderer/features/duty-blocks/model/view';
import type { BlockFormState } from '../src/renderer/features/duty-blocks/model/useBlockForm';
import { centreCmd, guestCount, guestKey, guestLine, guestsCmd, nextGuest, pickLine, seriesOptions, shareCmd, shareRows } from '../src/renderer/pages/settings/model/centreView';
import { FIELD_TIPS } from '../src/renderer/shared/lib/fieldTips';
import { ROUTES, searchSettings } from '../src/renderer/pages/settings/model/settingsIndex';
import { fakeState } from './fixtures';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

const D = '2026-10-14';
const G = { s: 'Δ' as const, y: 2026, from: '2026-10-01' };
let seq = 0;
const ctx: Ctx = { today: D, newId: () => 'p' + ++seq };
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
function mk(over: Record<string, unknown> = {}): AppState {
  const s0 = fakeState(30);
  let s: AppState = { ...s0, people: s0.people.map((p) => ({ ...p, essos: p.id > 20 ? '2026 Δ΄' : '2026 Γ΄' })), settings: { ...s0.settings, phase: 'spen', mode: 'unit', centreToo: true, guests: [G], ...over } as never };
  s = run(s, { t: 'addBlock', phase: 'spen', name: 'Πύλη', kind: 'other', armed: false, n: 1, per: 1, hrs: '', codes: ['Υ1'] });
  return run(s, { t: 'addBlock', phase: 'spen', name: 'Σκοπιά', kind: 'other', armed: false, n: 1, per: 1, hrs: '', codes: ['Υ2'], essoShare: true });
}
let world: H.World;
beforeAll(async () => { H.quietKnownWarnings(); H.installBrowserStubs(); H.freezeClock(); world = await H.makeWorld(); });
const withState = (s: AppState): H.World => ({ ...world, state: s, store: { ...world.store, state: s } });

describe('PD.2a: the model', () => {
  it('rows: only soldiers services, shared / who words', () => {
    const rows = shareRows(mk(), D);
    expect(rows.find((r) => r.name === 'Πύλη')).toMatchObject({ shared: false, who: 'organic' });
    expect(rows.find((r) => r.name === 'Σκοπιά')).toMatchObject({ shared: true, who: 'both' });
    // Michael 2/1/2027: Λ/Υ and Δ/Υ are services like the others, not shared until the user says so
    expect(rows.filter((r) => /^[ΛΔ]\/Υ$/.test(r.name)).map((r) => r.shared)).toEqual([false, false]);
  });
  it('«Μόνο ΕΣΣΟ»: shared, and «Ποιος κάνει τι» lets in only guests', () => {
    const s = mk();
    const b = blocksOf(s.settings, 'spen').find((x) => x.name === 'Σκοπιά')!;
    const caps = Object.fromEntries(s.people.filter((p) => p.id <= 20).map((p) => [p.id, { ['b:' + b.id]: 'Μόνο ΕΣΣΟ' }]));
    const only = shareRows({ ...s, caps: caps as never }, D).find((r) => r.name === 'Σκοπιά');
    expect(only?.who).toBe('esso');
  });
  it('each press is ONE command that changes only its own key', () => {
    const s = mk();
    const id = blocksOf(s.settings, 'spen').find((x) => x.name === 'Πύλη')!.id;
    const c = shareCmd(s, id, true)!;
    expect(c).toMatchObject({ t: 'editBlock', id, essoShare: true });
    const after = run(s, c);
    expect(blocksOf(after.settings, 'spen').find((x) => x.id === id)).toEqual({ ...blocksOf(s.settings, 'spen').find((x) => x.id === id)!, essoShare: true });
    expect(shareCmd(s, 'nope', true)).toBeNull();
    expect(centreCmd(false)).toMatchObject({ t: 'setSettings', settings: { centreToo: undefined } });
    expect(guestsCmd([], 'x')).toMatchObject({ settings: { guests: undefined } });
  });
  it('series choices, the next box, the count line, the pick line', () => {
    const s = mk();
    expect(seriesOptions(s, D, s.settings.guests![0]).some((o) => o.key === guestKey(G))).toBe(true);
    expect(nextGuest(s, D)).not.toBeNull();
    // the first box never proposes a series that the unit's own men already have (the real app proposed the running one)
    const none = mk({ guests: undefined });
    const first = nextGuest(none, D)!;
    expect(guestCount({ ...none, settings: { ...none.settings, guests: [first] } }, first)).toBe(0);
    expect(guestKey(first)).not.toBe('2026Γ'); expect(guestKey(first)).not.toBe('2026Δ');
    expect(nextGuest(mk({ guests: [G, { s: 'Α', y: 2027, from: '2027-01-05' }] }), D)).toBeNull(); // two at most
    expect(guestCount(s, G)).toBe(10);
    expect(guestLine(64, G)).toBe('64 στρατιώτες της ΕΣΣΟ 2026 Δ΄ στην εφαρμογή.');
    expect(pickLine(3, 2)).toContain('3 νέοι στρατιώτες θα μπουν'); expect(pickLine(0, 5)).toContain('Δεν βρέθηκαν νέοι');
  });
  it('the settings search finds «Κέντρο»', () => { expect(searchSettings('κέντρο').some((e) => e.label === 'Λειτουργεί και ως Κέντρο')).toBe(true); expect(ROUTES).toBeTruthy(); });
  it('every new label has a tip', () => { for (const k of ['block.essoShare', 'centre.series', 'centre.from', 'centre.to']) expect((FIELD_TIPS as Record<string, string>)[k], k).toBeTruthy(); });
});

describe('PD.2a: the card', () => {
  const html = (s: AppState) => H.renderIn(withState(s), 'templates', { tab: 'unit' }, createElement(CentreCard as never));
  it('unit mode, switch on: the box, the buttons, the table', () => {
    const h = html(mk());
    for (const t of ['Λειτουργεί και ως Κέντρο', 'Η μονάδα δέχεται μια ΕΣΣΟ για λίγο καιρό', 'ΕΣΣΟ που έρχεται', 'Φέρε κι άλλους…', '+ Και δεύτερη ΕΣΣΟ', 'Υπηρεσίες: ποιες μοιράζονται με την ΕΣΣΟ', 'Πύλη', 'Μόνο οργανική', 'Οργανική και ΕΣΣΟ, με μία σειρά δικαιοσύνης', '10 στρατιώτες της ΕΣΣΟ 2026 Δ΄']) expect(h, t).toContain(t);
  });
  it('switch off: only the switch; centre mode: nothing', () => {
    const off = html(mk({ centreToo: undefined }));
    expect(off).toContain('Λειτουργεί και ως Κέντρο'); expect(off).not.toContain('Φέρε κι άλλους…'); expect(off).not.toContain('Υπηρεσίες: ποιες μοιράζονται');
    expect(html(mk({ mode: 'centre' }))).not.toContain('Λειτουργεί και ως Κέντρο');
  });
  it('the service form shows «Μοιράζεται με την ΕΣΣΟ» only while guests count', () => {
    const f = initialForm(undefined);
    const form = { f, set: () => {} } as unknown as BlockFormState;
    const draw = (s: AppState) => H.renderIn(withState(s), 'guard', {}, createElement(EssoShareField as never, { form }));
    expect(draw(mk())).toContain('Μοιράζεται με την ΕΣΣΟ');
    expect(draw(mk({ centreToo: undefined }))).not.toContain('Μοιράζεται με την ΕΣΣΟ');
    expect(draw(mk({ mode: 'centre' }))).not.toContain('Μοιράζεται με την ΕΣΣΟ');
  });
});
