// The register screens: the «Μητρώο» tab of «Οπλισμός», the «Οχήματα» screen, the «Χρεωμένα» rows and the settings card.
//
// Purpose: a behaviour net for the pages ported from main (#346–#348). It renders each part on a state with a few weapons,
//   one item of material and two vehicles, and checks what the user reads (texts, counts, links), not the markup.
// Does NOT: click (react-dom/server renders the first render only) or write the Excel (test/assets.test.ts and
//   test/vehicles.test.ts do).
// Data: the 12 soldiers of the snapshot state; the assets are made with the real commands.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { ComponentType } from 'react';
import * as H from './support/screens-harness';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { VehiclesScreen } from '../src/renderer/pages/vehicles';
import { WeaponsScreen } from '../src/renderer/pages/weapons';
import { HeldBlock } from '../src/renderer/entities/asset';
import { AssetsCard } from '../src/renderer/pages/settings/ui/sections/AssetsCard';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: H.TODAY, newId: () => 'x' + ++n }).state;
const save = (s: AppState, asset: object) =>
  run(s, { t: 'saveAsset', asset: { state: 'ok', ...asset } as never, date: H.TODAY });

let world: H.World;
let withAssets: H.World;
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
  const soldier = world.state.people.find((p) => p.active)!;
  let s = save(world.state, { cat: 'diopt', type: 'ΔΙΟΠΤΡΑ', no: 'ΔΙ-77', holder: { k: 'person', pid: soldier.id } });
  s = save(s, {
    cat: 'troxofora',
    type: 'ΜΑΝ 6t',
    no: 'ΕΣ 12345',
    plate: 'ΕΣ 12345',
    km: 48210,
    driver: { k: 'person', pid: soldier.id },
  });
  s = save(s, { cat: 'erpystr', type: 'M113', no: 'ΕΣ 30411', plate: 'ΕΣ 30411', km: 6120, state: 'repair' });
  withAssets = { ...world, state: s, store: { ...world.store, state: s } };
});

const html = (
  w: H.World,
  view: string,
  params: Record<string, unknown>,
  comp: ComponentType<never>,
  props: object = {},
) => H.renderComponent(w, view, params, comp, props);
const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('«Μητρώο όπλων» and «Υλικό» of «Οπλισμός»', () => {
  it('weapons tab: its own tabs and tools, weapons only (no material, no vehicle)', () => {
    const out = text(html(withAssets, 'weapons', { wtab: 'mitroo' }, WeaponsScreen as never));
    for (const word of [
      'Όπλα ανά άτομο',
      'Μητρώο όπλων',
      'Υλικό',
      'Όλα',
      'Χρεωμένα',
      'Αχρέωτα',
      '+ Νέο όπλο',
      'Περισσότερα',
      'Εκτύπωση',
      'Άλλα φίλτρα', // category and types: test/pr233-register-view.test.ts opens it
    ])
      expect(out, word).toContain(word);
    expect(out).not.toContain('ΔΙ-77'); // material lives in its own tab
    expect(out).not.toContain('ΕΣ 12345'); // vehicles live on their own screen
  });
  it('material tab: the material, with its number, and no weapon', () => {
    const out = text(html(withAssets, 'weapons', { wtab: 'yliko' }, WeaponsScreen as never));
    for (const word of ['+ Νέο υλικό', 'Είδος', 'Αριθμός', 'Κατάσταση', 'ΔΙ-77']) expect(out, word).toContain(word);
    expect(out).not.toContain('ΕΣ 12345');
  });
  it('takes the search of the link from a person sheet', () => {
    const out = html(withAssets, 'weapons', { wtab: 'yliko', aq: 'ΔΙ-77' }, WeaponsScreen as never);
    expect(out).toMatch(/type="search"[^>]*value="ΔΙ-77"/);
  });
});

describe('«Οχήματα»', () => {
  it('lists the vehicles, with the five counts and the kinds at the left (one kind drawn)', () => {
    const out = text(html(withAssets, 'vehicles', {}, VehiclesScreen as never));
    for (const word of [
      'Οχήματα',
      '+ Νέο όχημα',
      'Σύνολο',
      'Διαθέσιμα',
      'Σε ακινησία',
      'Προς επισκευή',
      'Τροχοφόρα',
      'Ερπυστριοφόρα',
    ])
      expect(out, word).toContain(word);
    expect(out).toContain('ΕΣ 12345');
    expect(out).not.toContain('ΕΣ 30411'); // another kind: drawn only after its press
    expect(out).not.toContain('ΔΙ-77');
    expect(out).not.toContain('Στοιχεία'); // no card until a row is chosen
  });
  it('opens the card of the vehicle named by the link (vsel)', () => {
    const id = withAssets.state.assets!.find((a) => a.plate === 'ΕΣ 12345')!.id;
    const out = text(html(withAssets, 'vehicles', { vsel: id }, VehiclesScreen as never));
    expect(out).not.toContain('↑/↓ '); // the side panel has no «n/N»
    for (const word of ['Στοιχεία', 'Καύσιμα / Χιλιόμετρα', 'Ιστορικό', '+ Γέμισμα…', 'Άλλαξε', 'Περισσότερα'])
      expect(out, word).toContain(word);
    expect(out).toContain('48.210');
  });
  it('says there is no vehicle, and offers the default categories when the settings have none', () => {
    const settings = {
      ...world.state.settings,
      assets: { cats: [{ id: 'c1', name: 'Τυφέκια', kind: 'weapon', types: [], fields: [] }] },
    };
    const bare = { ...world.state, settings } as AppState;
    const out = text(
      html({ ...world, state: bare, store: { ...world.store, state: bare } }, 'vehicles', {}, VehiclesScreen as never),
    );
    expect(out).toContain('Δεν υπάρχει κατηγορία οχημάτων στο μητρώο');
    expect(text(html(world, 'vehicles', {}, VehiclesScreen as never))).toContain('Δεν υπάρχει ακόμα όχημα');
  });
});

describe('«Χρεωμένα» in the sheets', () => {
  it('shows the material and the vehicle the soldier holds or drives, with links', () => {
    const soldier = withAssets.state.assets!.find((a) => a.no === 'ΔΙ-77')!.holder as { pid: number };
    const out = html(withAssets, 'people', {}, HeldBlock as never, { pid: soldier.pid });
    expect(text(out)).toContain('Χρεωμένα');
    expect(text(out)).toContain('ΔΙ-77');
    expect(text(out)).toContain('ΜΑΝ 6t ΕΣ 12345');
    expect(text(out)).toContain('(οδηγός)');
    expect(out).toContain('data-held-veh');
    expect(text(out)).toContain('Στο Υλικό (');
    expect(text(out)).toContain('Στα Οχήματα (1)');
  });
  it('shows nothing for a person who holds nothing', () => {
    expect(html(world, 'people', {}, HeldBlock as never, { pid: -5 })).not.toContain('Χρεωμένα');
  });
});

describe('«Ρυθμίσεις › Οπλισμός και υλικό»', () => {
  it('lists every category in three groups, then the place words and the warning days', () => {
    const out = text(html(withAssets, 'templates', { tab: 'assets' }, AssetsCard as never));
    for (const word of [
      'Όπλα',
      'Υλικό',
      'Οχήματα',
      'Τροχοφόρα',
      'Ερπυστριοφόρα',
      'Λέξεις θέσης',
      'Προειδοποίηση συντήρησης',
      '+ Κατηγορία',
      'Επαναφορά προεπιλογών',
    ])
      expect(out, word).toContain(word);
  });
  it('shows the hours box and the km of a vehicle category when it is the chosen one', () => {
    const settings = {
      ...withAssets.state.settings,
      assets: { cats: [{ id: 'erpystr', name: 'Ερπυστριοφόρα', kind: 'vehicle', types: [], fields: [] }] },
    };
    const state = { ...withAssets.state, settings } as AppState;
    const out = text(
      html(
        { ...withAssets, state, store: { ...withAssets.store, state } },
        'templates',
        { tab: 'assets' },
        AssetsCard as never,
      ),
    );
    expect(out).toContain('Μετρά ώρες κινητήρα');
    expect(out).toContain('Συντήρηση κάθε N χλμ');
  });
});
