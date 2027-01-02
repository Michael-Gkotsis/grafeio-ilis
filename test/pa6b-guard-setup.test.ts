// PA.6b (Michael 15/12, mockups B16 B17 B18): the setup of the duties moves from Ρυθμίσεις › Υπηρεσίες into the screen
// Υπηρεσίες, as the tabs «Σ.Ι. και καταστάσεις» and «Ρύθμιση».
//
// Purpose: the two tabs exist and can hide, each part of «Ρύθμιση» opens under its back line, `gopen` still opens the
//   parts, Ρυθμίσεις shows the moved line with its links, and the settings search opens the new places.
// Does NOT: press the cards (test/ux-who-words.test.ts and test/settings-blocks-view.test.ts do), or write any paper.
// Covering: src/renderer/pages/guard/ui/setup/, pages/settings/ui/sections/DutyMoved.tsx, pages/settings/model/settingsIndex.ts.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import { SCREEN_TABLE, shownTabs } from '../src/renderer/shared/lib/shown';
import { guardTabs } from '../src/renderer/pages/guard/model/guardView';
import { SetupTab } from '../src/renderer/pages/guard/ui/setup/SetupTab';
import { SistatTab, sistatLine } from '../src/renderer/pages/guard/ui/setup/SistatTab';
import { GuardScreen } from '../src/renderer/pages/guard';
import { HUB_ROWS } from '../src/renderer/pages/guard/model/setup/dutyHub';
import { TemplatesScreen } from '../src/renderer/pages/settings';
import { DutyMoved } from '../src/renderer/pages/settings/ui/sections/DutyMoved';
import { ROUTES, searchSettings } from '../src/renderer/pages/settings/model/settingsIndex';
import * as H from './support/screens-harness';
import { startSession, type Session } from './support/probe';
import { flat, textOfHtml } from './support/html';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

let world: H.World;
let session: Session | null = null;
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
});
afterEach(() => {
  session?.stop();
  session = null;
});

const noop = () => undefined;
const setup = (params: Record<string, unknown>) =>
  H.renderIn(world, 'guard', params, createElement(SetupTab, { onTab: noop, onFixed: noop }));
const text = (html: string) => textOfHtml(html);

describe('the two new tabs of Υπηρεσίες', () => {
  it('come after «Εξαιρέσεις» and stand before «Στρατόπεδο»', () => {
    const tabs = guardTabs(0, 0, false);
    expect(tabs.map((t) => t.value)).toEqual(['posts', 'check', 'who', 'skips', 'sistat', 'setup', 'camp']);
    expect(tabs.slice(4).map((t) => t.label)).toEqual(['Σ.Ι. και καταστάσεις', 'Ρύθμιση', 'Στρατόπεδο']);
  });
  it('can be hidden like the other tabs (Ρυθμίσεις › Οθόνες και καρτέλες)', () => {
    const guard = SCREEN_TABLE.find((s) => s[0] === 'guard');
    expect(guard?.[3].map((t) => t[0])).toEqual(['posts', 'check', 'who', 'skips', 'sistat', 'setup', 'camp']);
    const shown = shownTabs({ hide: ['@2', 'guard.setup'] } as never, 'guard', guardTabs(0, 0, false));
    expect(shown.map((t) => t.value)).not.toContain('setup');
  });
});

describe('«Ρύθμιση»', () => {
  it('shows the rows of the old hub except the Σ.Ι./καταστάσεις ones, the note and the cadre link', () => {
    const t = text(setup({}));
    for (const title of ['Οι υπηρεσίες της μονάδας', 'Κανόνες υπηρεσιών', 'Ώρες', 'Αργίες', 'Υπηρεσίες στελεχών']) {
      expect(t, title).toContain(title);
    }
    expect(t).toContain('Τώρα:');
    expect(t).not.toContain('Ποιος μπαίνει πού: Σ.Ι.');
    expect(t).toContain(
      'Όλα αυτά ήταν στις Ρυθμίσεις › Υπηρεσίες. Τώρα είναι εδώ, δίπλα στις θέσεις. Η αναζήτηση των Ρυθμίσεων τα βρίσκει ακόμα.',
    );
    expect(t).toContain('Υπηρεσίες στελεχών ›');
    expect(HUB_ROWS.filter((r) => 'gtab' in r.go).map((r) => r.key)).toEqual(['si', 'stat']);
  });
  it.each([
    ['blocks', 'Οι υπηρεσίες της μονάδας'],
    ['hol', 'Αργίες'],
    ['rules', 'Κανόνες υπηρεσιών'],
    ['order', 'Κανόνες υπηρεσιών'],
    ['hours', 'Ώρες'],
  ])('part %s opens under the line «‹ Υπηρεσίες › Ρύθμιση › %s»', (gset, label) => {
    const html = setup({ gset });
    expect(flat(html)).toContain('aria-label="Πού είσαι"');
    expect(text(html)).toContain('‹ Υπηρεσίες › Ρύθμιση › ' + label);
  });
  it('the rules page is the body of the dialog: the three tabs and one «Αποθήκευση»', () => {
    const t = text(setup({ gset: 'rules' }));
    for (const x of ['Κανόνες', 'Πώς διαλέγει η εφαρμογή', 'Ώρες', 'Άκυρο', 'Αποθήκευση']) expect(t, x).toContain(x);
  });
});

describe('«Σ.Ι. και καταστάσεις»', () => {
  it('has the line of the set, the Σ.Ι. card, the link to the list and the card of the statuses', () => {
    const html = H.renderIn(world, 'guard', {}, createElement(SistatTab as ComponentType<object>));
    const t = text(html);
    expect(t).toContain(sistatLine(world.state.settings.phase === 'spen' ? 'ΣΠΕΝ' : 'ΣΒΕΝ'));
    expect(t).toContain('Σ.Ι. άοπλων');
    expect(t).toContain('Άλλαξε τη λίστα');
    expect(t).toContain('Με λόγια');
  });
});

describe('the old routes still open the new places', () => {
  const open = (gopen: string) => {
    const sets: unknown[] = [];
    session?.stop();
    session = startSession(() =>
      H.renderIn(
        world,
        'guard',
        { gopen },
        createElement(GuardScreen as ComponentType<object>),
        {},
        { set: (p: unknown) => sets.push(p) },
      ),
    );
    session.render();
    session.flushEffects();
    const after = session.render();
    return { sets, tab: flat(after).match(/role="tab" aria-selected="true">([^<]*)</)?.[1] };
  };
  it.each([
    ['rules', 'rules'],
    ['order', 'order'],
    ['hours', 'hours'],
    ['blocks', 'blocks'],
    ['hol', 'hol'],
  ])('gopen=%s opens the tab «Ρύθμιση» part %s and is consumed', (gopen, gset) => {
    const r = open(gopen);
    expect(r.tab).toBe('Ρύθμιση');
    expect(r.sets).toContainEqual({ gopen: undefined, gset });
  });
  it.each(['sistat', 'si', 'stat'])('gopen=%s opens «Σ.Ι. και καταστάσεις»', (gopen) => {
    expect(open(gopen).tab).toBe('Σ.Ι. και καταστάσεις');
  });
  it('gopen=setup opens the rows of «Ρύθμιση»', () => {
    expect(open('setup').tab).toBe('Ρύθμιση');
  });
});

describe('Ρυθμίσεις', () => {
  it('the section «Υπηρεσίες» is one line with two links, and the side list marks it', () => {
    const html = H.renderIn(
      world,
      'templates',
      { tab: 'duty' },
      createElement(TemplatesScreen as ComponentType<object>),
    );
    const t = text(html);
    expect(t).toContain(
      'Οι υπηρεσίες, οι κανόνες, οι ώρες, οι αργίες και ποιος μπαίνει πού είναι τώρα στη σελίδα Υπηρεσίες › Ρύθμιση και Υπηρεσίες › Σ.Ι. και καταστάσεις.',
    );
    expect(t).toContain('Ρύθμιση ›');
    expect(t).toContain('Σ.Ι. και καταστάσεις ›');
    expect(t).toContain('μεταφέρθηκαν');
    expect(text(H.renderIn(world, 'templates', {}, createElement(DutyMoved as ComponentType<object>)))).not.toContain(
      'Κωδικοί',
    );
  });
  it('the search finds the moved parts and opens them in Υπηρεσίες', () => {
    const where = (q: string) => searchSettings(q).map((e) => e.where);
    expect(where('αργιες')).toContain(ROUTES.holidays);
    expect(where('σι')).toContain(ROUTES.sistat);
    expect(where('νεα υπηρεσια')).toContain(ROUTES.blocks);
    expect(ROUTES.holidays).toMatchObject({ view: 'guard', params: { gopen: 'hol' } });
    expect(ROUTES.sistat).toMatchObject({ view: 'guard', params: { gopen: 'sistat' } });
  });
});
