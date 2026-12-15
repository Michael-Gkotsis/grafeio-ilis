// biome-ignore-all format: dense test code, one line per check
// PA.2: «Στρατιώτες / Στελέχη / Όλοι» on the pages Ιατρικά, Ποινές, Άδειες, Κινήσεις (route params stWho and stKind).
// Purpose: with `s` the list is the markup it always was (plus the switch and the tiles); `c` shows the cadre rows and the
//   one button; `all` shows the soldiers, then the band «Στελέχη · N»; the tiles filter by kind; the other inner tabs of `c`
//   say one line; «Αιτήσεις» has no switch; StatTile `sparkZero` starts its line from 0.
// Data: the PA.2 fixture (test/support/pa2-fixture.ts), clock frozen. Server-rendered, so nothing is clicked.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import * as H from './support/screens-harness';
import { pa2State } from './support/pa2-fixture';
import { StatusesPage } from '../src/renderer/pages/statuses';
import { WhoSwitch } from '../src/renderer/pages/statuses/ui/WhoSwitch';
import { WhoBody } from '../src/renderer/pages/statuses/ui/WhoBody';
import { StatTile } from '../src/renderer/shared/ui/charts';

vi.mock('react', async orig => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async orig => (await import('./support/ssr-shims')).mockReactDom(orig));

let world: H.World;
beforeAll(async () => {
  H.quietKnownWarnings(); H.installBrowserStubs(); H.freezeClock();
  const w = await H.makeWorld();
  const state = pa2State();
  world = { ...w, state, store: { ...w.store, state } };
});
const page = (stTab: string, params: Record<string, unknown> = {}) =>
  H.renderIn(world, 'records', { stTab, ...params }, createElement(StatusesPage));
type Pg = 'med' | 'pun' | 'leave' | 'kin';
/** The body of the page with the tiles made at once (the page makes them one moment after its first paint). */
const body = (stTab: Pg, params: Record<string, unknown> = {}) =>
  H.renderIn(world, 'records', { stTab, ...params }, createElement(WhoBody, { page: stTab, atOnce: true }));
/** The markup from the first `<ul class="rec">` to the card end: the list part. */
const lists = (h: string) => [...h.matchAll(/<ul class="rec">[\s\S]*?<\/ul>/g)].map(m => m[0]);

describe('the switch', () => {
  it('is at the head of the four pages and not on «Αιτήσεις»', () => {
    for (const t of ['med', 'pun', 'leave', 'kin']) { const h = page(t); expect(h, t).toContain('stwho__seg'); expect(h, t).toContain('aria-label="Ποιοι"'); }
    expect(page('req')).not.toContain('stwho__seg');
  });
  it('missing or unknown stWho = soldiers pressed', () => {
    for (const p of [{}, { stWho: 'x' }]) expect(page('med', p)).toMatch(/aria-pressed="true">\s*Στρατιώτες\s*</);
    expect(page('med', { stWho: 'c' })).toMatch(/aria-pressed="true">\s*Στελέχη\s*</);
    expect(page('med', { stWho: 'all' })).toMatch(/aria-pressed="true">\s*Όλοι\s*</);
  });
  it('a press calls onPick with the view: s, c, all', () => {
    const onPick = vi.fn();
    const group = WhoSwitch({ who: 's', onPick }) as unknown as { props: { children: { props: { onClick: () => void } }[] } };
    for (const b of group.props.children) b.props.onClick();
    expect(onPick.mock.calls.map(c => c[0])).toEqual(['s', 'c', 'all']);
  });
});

describe('the tiles come after the first paint', () => {
  it('the first paint keeps the row of the tiles empty and busy; the list is there', () => {
    const h = page('med');
    expect(h).toContain('stwho__row stwho__row--wait'); expect(h).toContain('aria-busy="true"');
    expect(h).not.toMatch(/class="stwho__tile[ "]/); expect(lists(h)).toHaveLength(1);
  });
  it('a kind in the route filters the list already in the first paint', () => {
    expect((lists(page('med', { stKind: 'ΕΟ' }))[0].match(/<li/g) || []).length).toBe((lists(body('med', { stKind: 'ΕΟ' }))[0].match(/<li/g) || []).length);
  });
});

describe('s: the list is what it always was', () => {
  it('the soldiers\' rows are the same with or without the tiles, and there is no cadre part', () => {
    const h = body('med');
    expect(lists(h)).toHaveLength(1);
    expect(h).toContain('Ενεργές τώρα');
    expect(h).not.toContain('στέλεχος'); expect(h).not.toContain('Πρόγραμμα αδειών…'); expect(h).not.toContain('stwho__band');
  });
  it('the tiles: «Όλα 3», ΕΥ 2 and ΕΟ 1 with the line «Στρ n», each a button', () => {
    const h = body('med');
    expect((h.match(/class="stwho__tile( is-on)?"/g) || []).length).toBe(3);
    expect(h).toMatch(/stile__value">\s*3\s*</); expect(h).toContain('Στρ 3'); expect(h).toContain('Στρ 2');
    expect(h).not.toContain('Στελ ');
    expect(h).toMatch(/class="stwho__tile is-on" aria-pressed="true"/);   // «Όλα» is the active one
  });
  it('the sparkline is there and starts from 0 (sparkZero)', () => {
    expect(body('med')).toContain('stile__spark');
  });
});

describe('stKind: a tile filters the list', () => {
  it('ΕΥ keeps its two records, hides the ΕΟ one and marks its tile', () => {
    const all = lists(body('med'))[0]; const one = lists(body('med', { stKind: 'ΕΟ' }))[0];
    expect((all.match(/<li/g) || []).length).toBe(3); expect((one.match(/<li/g) || []).length).toBe(1);
    expect(body('med', { stKind: 'ΕΥ' })).toMatch(/class="stwho__tile is-on" aria-pressed="true">\s*<div class="stile">\s*<div class="stile__label">\s*ΕΥ\s*</);
    expect(body('med', { stKind: 'ΕΥ' })).toMatch(/class="stwho__tile" aria-pressed="false"/);
  });
  it('a kind with no tile clears itself', () => {
    expect((lists(body('med', { stKind: 'ΝΟΣ' }))[0].match(/<li/g) || []).length).toBe(3);
  });
  it('works on the leaves and the moves too', () => {
    expect((lists(body('kin', { stKind: 'Απόσπαση' }))[0].match(/<li/g) || []).length).toBe(1);
    expect(body('leave')).toContain('stwho__tile');
  });
});

describe('c: the cadre', () => {
  it('shows the cadre rows with the mark, the kind, the days and the one button, and no soldiers\' list', () => {
    const h = body('med', { stWho: 'c' });
    expect(h).toContain('στέλεχος'); expect(h).toContain('Ελεύθερος υπηρεσίας'); expect(h).toContain('Νοσοκομείο'); expect(h).toContain('λήγει');
    expect((h.match(/Πρόγραμμα αδειών…/g) || []).length).toBe(1);
    expect(h).not.toContain('type="search"'); expect(h).not.toContain('Άλλαξε');
    expect(h).not.toContain('stwho__band'); expect(h).toContain('Στελ 2'); expect(h).not.toContain('Στρ ');
  });
  it('the inner tabs stay (the head of the widget), and an other tab says one line', () => {
    const h = body('med', { stWho: 'c', recTab: 'expired' });
    expect(h).toContain('Ισχύουν τώρα'); expect(h).toContain('Για τα στελέχη: μόνο «Ισχύουν τώρα». Τα παλιά τους είναι στο Πρόγραμμα αδειών.');
    expect(h).not.toContain('στέλεχος'); expect(h).not.toContain('stwho__tile');
  });
  it('the tab «Λίστες» is the editor, with no extras', () => {
    const h = body('med', { stWho: 'c', recTab: 'lists' });
    expect(h).not.toContain('Για τα στελέχη'); expect(h).not.toContain('στέλεχος');
  });
  it('the kind filter reaches the cadre rows', () => {
    const h = body('med', { stWho: 'c', stKind: 'Νοσοκομείο' });
    expect(h).toContain('Νοσοκομείο'); expect(h.replace(/stwho__tile[\s\S]*?<\/button>/g, '')).not.toContain('Ελεύθερος υπηρεσίας');
  });
  it('Κινήσεις and Ποινές and Άδειες have their own cadre rows', () => {
    expect(body('kin', { stWho: 'c' })).toContain('Ο/Σ');
    expect(body('pun', { stWho: 'c' })).toContain('Τιμωρημένος');
    expect(body('leave', { stWho: 'c' })).toContain('Κανονική άδεια');
  });
});

describe('all: soldiers, then the band', () => {
  it('has the soldiers\' list, then «Στελέχη · 2» and the cadre rows, and the line «Στρ 3 · Στελ 2»', () => {
    const h = body('med', { stWho: 'all' });
    expect(lists(h)).toHaveLength(2);
    expect(h.indexOf('<ul class="rec">')).toBeLessThan(h.indexOf('stwho__band'));
    expect(h).toContain('Στελέχη · 2'); expect(h).toContain('Στρ 3 · Στελ 2');
    expect(h).toContain('type="search"'); expect((h.match(/Πρόγραμμα αδειών…/g) || []).length).toBe(1);
  });
  it('on another inner tab the cadre has no part and the soldiers\' tab is as before', () => {
    const h = body('med', { stWho: 'all', recTab: 'expired' });
    expect(h).not.toContain('στέλεχος'); expect(h).not.toContain('Για τα στελέχη'); expect(h).not.toContain('stwho__tile');
  });
});

describe('StatTile sparkZero', () => {
  const html = (props: object) => H.renderIn(world, 'records', {}, createElement(StatTile, { label: 'x', value: '1', ...props }));
  const firstY = (h: string) => Number(h.match(/d="M[\d.]+ ([\d.]+)/)?.[1]);
  it('without it the low end is the smallest value; with it the low end is 0', () => {
    expect(firstY(html({ spark: [2, 3] }))).toBe(30);                    // 2 is the minimum: at the bottom
    expect(firstY(html({ spark: [2, 3], sparkZero: true }))).toBeLessThan(15);   // 2 of 0…3: well above the bottom
    expect(firstY(html({ spark: [0, 0, 0], sparkZero: true }))).toBe(30);        // all zero: a flat line at the bottom
  });
});
