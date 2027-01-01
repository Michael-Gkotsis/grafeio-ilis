// UX 22/10 (Π4, Π5, Μ6, Μ9, Χ2, Χ3): ό,τι χρειάζεται φαίνεται σε 1366×698 και σε 1024, χωρίς κομμένα κείμενα.
//
// Phase 0.4: this file used to read app.ts, other.ts, cadre.ts, people.ts and styles.css as text. It now renders the screens
// and the app shell with the 0.3a harness and asserts on the markup, and reads the CSS through test/support/css.ts (any
// file, @media aware). What a server render cannot show (real pixel sizes, truncation by width) is covered by the browser
// tool of Phase 0.3b (`styles-diff`, 1024 px): this test pins the markup and the CSS rules that produce the fit.
import { afterEach, beforeAll, describe, it, expect, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SideNav } from '../src/renderer/app/SideNav';
import { siShort } from '../src/shared/si';
import { GUIDE } from '../src/renderer/guideText';
import { areaFor } from '../src/renderer/guideTopic';
import { CadreScreen } from '../src/renderer/screens/cadre';
import { HkaiScreen } from '../src/renderer/screens/other';
import { PeopleScreen } from '../src/renderer/screens/people';
import * as H from './support/screens-harness';
import { captureDocumentListeners, startSession, type DocumentKeys, type Session } from './support/probe';
import { buttonsOf, textsIn } from './support/html';
import { appRenderer, loadWorld, type BehaviourWorld } from './support/behaviour';
import { readStyles, type CssRule } from './support/css';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

let bw: BehaviourWorld;
let session: Session | null = null;
let keys: DocumentKeys | null = null;
beforeAll(async () => {
  bw = await loadWorld();
});
afterEach(() => {
  session?.stop();
  session = null;
  keys?.restore();
  keys = null;
});

const rules = readStyles();
/** Declarations of the rules whose selector list contains `selector`; `media` picks rules inside a matching @media, none: outside any. */
const declsOf = (selector: string, media?: RegExp): CssRule['decls'][] =>
  rules
    .filter(
      (r) =>
        r.selectors.includes(selector) &&
        (media ? r.at.some((a) => media.test(a)) : !r.at.some((a) => a.startsWith('@media'))),
    )
    .map((r) => r.decls);
const flatten = (html: string) =>
  html
    .split('\n')
    .map((l) => l.trim())
    .join('');

describe('διάταξη', () => {
  it('ΗΚΑΙ: Excel, Εκτύπωση και Υπογραφές στο στρώμα «Το χαρτί», μία φορά και όχι κάτω από την προεπισκόπηση', () => {
    const out = H.renderIn(bw.world, 'hkai', {}, createElement(HkaiScreen as never));
    const html = flatten(out);
    const head = html.indexOf('<div class="page-head">'),
      dock = html.indexOf('<section class="paper-dock"');
    expect(head).toBeGreaterThan(0);
    expect(dock).toBeGreaterThan(head);
    expect(html.slice(head, dock)).toContain('ΗΚΑΙ της 09/11/2026');
    // UX v2 step 3: the three actions are in the dock «Το χαρτί» (UX rule R3), and each exists exactly once on the screen
    const labels = ['Αποθήκευση σε Excel', 'Εκτύπωση', 'Υπογραφές στο χαρτί…'];
    // PR 2.10: the print button names its paper and day («Εκτύπωση ΗΚΑΙ Δευ 09/11»)
    const plain = (l: string) => (l.startsWith('Εκτύπωση ') ? 'Εκτύπωση' : l);
    const all = buttonsOf(out).map((b) => plain(b.label));
    const inDock = buttonsOf(html.slice(dock)).map((b) => plain(b.label));
    for (const label of labels) {
      expect(inDock, label).toContain(label);
      expect(
        all.filter((l) => l === label),
        label,
      ).toHaveLength(1);
    }
  });
  it('μενού: ο Οδηγός και το Ιστορικό βγήκαν (? και «⋯»), μπήκαν οι Σημειώσεις· κουμπιά 30 px ώστε να χωρά σε 1366×698 χωρίς κύλιση', () => {
    const out = H.renderApp(bw.world, { nav: 'rail' });
    const html = flatten(out);
    const nav = /<nav class="sidenav"[^>]*>(.*?)<\/nav>/.exec(html)![1];
    const items = [...nav.matchAll(/<button[^>]*class="navbtn"[^>]*aria-label="([^"]*)"/g)].map((m) =>
      m[1].replace(/ \(\d+\)$/, ''),
    );
    expect(items).toContain('Σημειώσεις');
    expect(items).not.toContain('Οδηγός');
    expect(items).not.toContain('Ιστορικό');
    expect(items.at(-1)).toBe('Ρυθμίσεις'); // Ρυθμίσεις is the last screen, pushed to the bottom
    expect(html).toContain('aria-label="Περισσότερα"'); // U4: the history is an item of the «⋯» menu of the top bar
    expect(html).toContain('aria-label="Βοήθεια"'); // and the guide the «?» button
    // Michael 15/12 (card): the group «Καταστάσεις» folds on a short window. Open it has a title and 6 rows (it would not fit
    // 698 px), folded it is ONE row, in the place the old row «Καταστάσεις» had, so the count and the heights are the old ones.
    const foldedNav = /<nav class="sidenav"[^>]*>(.*?)<\/nav>/.exec(
      flatten(
        renderToStaticMarkup(
          createElement(SideNav, {
            menu: { view: 'home', badges: { guard: 0, requests: 0, notes: 0 }, go: () => {}, shown: (v) => v !== 'exchange' },
            rail: true,
            toggleRail: () => {},
            foldedAtStart: true,
          }),
        ),
      ),
    )![1];
    const foldedItems = [...foldedNav.matchAll(/<button[^>]*class="navbtn"[^>]*aria-label="([^"]*)"/g)].map((m) => m[1]);
    expect(foldedItems).toContain('Καταστάσεις');
    for (const row of ['Ιατρικά', 'Ποινές', 'Άδειες', 'Αιτήσεις', 'Κινήσεις', 'Λήξεις']) expect(foldedItems).not.toContain(row);
    expect(items).toContain('Ιατρικά'); // and open (no measure yet) the rows are there
    // Michael 22/12: «Χαρτιά και υλικό» folds too: 5 rows (Ανταλλαγή is hidden here) become ONE
    expect(foldedItems).toContain('Χαρτιά και υλικό');
    expect(foldedItems).not.toContain('Έντυπα');
    expect(items).toHaveLength(foldedItems.length + (6 - 1) + (5 - 1));
    const nMenu = foldedItems.length;
    // one column: padding 16 + 3 headings (12 + 14 + 4) + the gap before Notes 12 + Settings block 8 + fold button 34 + 1 px gaps
    const columnNeed = (rowHeight: number) => nMenu * rowHeight + 16 + 3 * 30 + 12 + 8 + 34 + nMenu;
    // Michael 15/12 (card): «Αναλύσεις» got its own row, so a 698 px window had 31 px rows; 1/1/2027: «Θάλαμοι» got one, so 30 px
    expect(columnNeed(30)).toBeLessThanOrEqual(698 - 44); // the PC with a task bar: 698 high, 44 of them the top bar
    expect(columnNeed(36)).toBeLessThanOrEqual(768 - 44); // 1024×768: 36 px rows (narrower than 1300 px), folded too
    expect(columnNeed(30) + 4 * 32).toBeLessThanOrEqual(698 - 44); // and it still fits with «Χαρτιά και υλικό» opened
    expect(html).toContain('class="shell is-rail"');
    expect(declsOf('.navbtn').some((d) => d.height === 'var(--h-nav)')).toBe(true); // density and window height shrink it through the token (a 698 px window: 30 px, also in compact)
  });
  it('F1 = Οδηγός, Shift+F1 = Υπόμνημα, και το Υπόμνημα είναι θέμα του Οδηγού', () => {
    const open = () => {
      const render = appRenderer(bw.world);
      keys = captureDocumentListeners();
      session = startSession(render);
      session.render();
      session.flushEffects();
      return session;
    };
    const viewOf = (s: Session) =>
      s.contextValue<{ view: string; params: Record<string, unknown> }>((v) => typeof v.openPerson === 'function');
    const shift = open();
    expect(textsIn(shift.render(), 'h2')).not.toContain('Υπόμνημα κωδικών');
    keys!.dispatch('keydown', { key: 'F1', shiftKey: true });
    expect(textsIn(shift.render(), 'h2')).toContain('Υπόμνημα κωδικών'); // the legend opens over the screen ...
    expect(viewOf(shift).view).toBe('home'); // ... and the screen does not change
    shift.stop();
    keys!.restore();
    const guide = open();
    expect(viewOf(guide).view).toBe('home');
    keys!.dispatch('keydown', { key: 'F1' });
    guide.render();
    guide.flushEffects();
    guide.render();
    expect(viewOf(guide)).toMatchObject({ view: 'guide', params: { area: areaFor('home', {}) } }); // the help, at the area of the screen
    const lg = GUIDE.find((t) => t.id === 'legend')!;
    expect(GUIDE[0]).toBe(lg);
    expect(lg.body).toMatch(/\| \*\*ΕΥ\*\* \|/);
  });
  it('υπότιτλοι ολόκληροι, όχι κομμένοι με «…»', () => {
    // the rule exists (so the check is not about a class nobody styles) and never truncates ...
    const subs = declsOf('.page-head__sub');
    expect(subs.length).toBeGreaterThan(0);
    expect(subs.filter((d) => /ellipsis/.test(d['text-overflow'] ?? ''))).toEqual([]);
    expect(
      rules.filter(
        (r) => r.selectors.some((s) => /\.page-head__sub\b/.test(s)) && /ellipsis/.test(r.decls['text-overflow'] ?? ''),
      ),
    ).toEqual([]);
    // ... and the screen puts the whole sentence in the markup
    const out = H.renderIn(bw.world, 'hkai', {}, createElement(HkaiScreen as never));
    expect(flatten(out)).toContain(
      '<p class="page-head__sub">Η ημερήσια αναφορά. Βγαίνει μόνη της από τη Δύναμη. Εσύ την ελέγχεις και την τυπώνεις.</p>',
    );
  });
  it('Στελέχη: «Δήλωσε κατάσταση» αντί για σκέτο «+»', () => {
    const out = H.renderIn(bw.world, 'cadre', {}, createElement(CadreScreen as never));
    const labels = buttonsOf(out).map((b) => b.label);
    expect(labels).toContain('Δήλωσε κατάσταση');
    expect(labels).not.toContain('+');
  });
  it('Δυναμολόγιο σε στενή οθόνη: χωρίς Πατρώνυμο και Τηλέφωνο', () => {
    const render = () => H.renderIn(bw.world, 'people', {}, createElement(PeopleScreen as never));
    const wide = render();
    expect(wide).toContain('Πατρώνυμο');
    expect(wide).toContain('Τηλέφωνο');
    // the same screen when the window matches (max-width: 1279px): the columns go away, the rest stay
    const saved = (globalThis as unknown as { matchMedia: unknown }).matchMedia;
    const asked: string[] = [];
    (globalThis as unknown as { matchMedia: unknown }).matchMedia = (query: string) => {
      asked.push(query);
      return {
        matches: query === '(max-width: 1279px)',
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      };
    };
    try {
      const narrow = render();
      expect(asked).toContain('(max-width: 1279px)');
      expect(narrow).not.toContain('Πατρώνυμο');
      expect(narrow).not.toContain('Τηλέφωνο');
      expect(narrow).toContain('Θάλ.');
    } finally {
      (globalThis as unknown as { matchMedia: unknown }).matchMedia = saved;
    }
  });
  it('Σ.Ι. σύντομα σε στενές στήλες', () => {
    expect(siShort('Ι3 ΧΩΡΙΣ ΟΠΛΟ')).toBe('Ι3 Άοπλος');
    expect(siShort('Ι3 ΜΕ ΟΠΛΟ ΟΡΘΟΠΑΙΔΙΚΟ')).toBe('Ι3 Ένοπλος ΟΡΘΟΠΑΙΔΙΚΟ');
    expect(siShort('Ι1')).toBe('Ι1');
  });
});
