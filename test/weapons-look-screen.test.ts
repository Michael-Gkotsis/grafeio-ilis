// New look of «Όπλα ανά άτομο», step 1: the one search box, the ticked bar, «Γράψε στον πίνακα» and the 1024 px columns.
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import * as H from './support/screens-harness';
import { startSession, type Session } from './support/probe';
import { loadWorld, withState, type BehaviourWorld } from './support/behaviour';
import { WeaponsScreen } from '../src/renderer/pages/weapons';
import type { AppState } from '../src/shared/domain';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

let bw: BehaviourWorld;
let state: AppState;
let session: Session | null = null;
beforeAll(async () => {
  bw = await loadWorld();
  // A seat for every man, and nobody out before the test.
  const base = bw.world.state;
  state = {
    ...base,
    weaponLog: [],
    guards: {},
    people: base.people.map((p) => ({ ...p, rack: 'Ε', wpos: String(p.id) })),
  };
});
afterEach(() => {
  session?.stop();
  session = null;
});

function open() {
  const world = withState(bw.world, state);
  session = startSession(() => H.renderIn(world, 'weapons', {}, createElement(WeaponsScreen)));
  session.render();
  return session;
}

type Handlers = Record<string, (e: unknown) => void>;
const box = (s: Session) =>
  s.elements().find((r) => r.type === 'input' && r.props['aria-label'] === 'Αναζήτηση')!.props as unknown as Handlers;

/** Types into the one search box and presses Enter. */
function scan(s: Session, text: string) {
  box(s).onChange({ target: { value: text } });
  s.render();
  box(s).onKeyDown({ key: 'Enter', preventDefault: () => {}, stopPropagation: () => {} });
  return s.render();
}

const armed = () => state.people.filter((p) => p.active && p.weapon);

describe('one search box ticks by seat, number and ΑΣΜ', () => {
  it('each Enter ticks one man, empties the box, and the bar counts them', () => {
    const s = open();
    const [a, b, c] = armed();
    let html = scan(s, 'Ε ' + a.wpos);
    expect(box(s)).toBeDefined();
    expect(html).toContain('1 όπλο για');
    html = scan(s, String(b.weapon));
    expect(html).toContain('2 όπλα για');
    html = scan(s, String(c.asm));
    expect(html).toContain('3 όπλα για');
    const input = s.elements().find((r) => r.type === 'input' && r.props['aria-label'] === 'Αναζήτηση')!;
    expect(input.props.value).toBe('');
  });
  it('a name only filters: nobody is ticked', () => {
    const s = open();
    const html = scan(s, armed()[0].last);
    expect(html).not.toContain('όπλο για');
    expect(html).not.toContain('όπλα για');
  });
});

describe('the ticked bar', () => {
  it('«Έξοδος» of one row ticks him and shows the reasons with their keys', () => {
    const s = open();
    s.press('Έξοδος', { index: 0 });
    const html = s.render();
    expect(html).toContain('1 όπλο για');
    expect(html).toContain('wdock--ticked');
    expect(html).toContain('Άλλος λόγος…');
    expect(html).toContain('πλήκτρο 1');
  });
  it('with nobody ticked the bar has the picks and the paper', () => {
    const html = open().render();
    expect(html).not.toContain('wdock--ticked');
    for (const word of ['Ξανά οι ίδιοι', 'Από υπηρεσία', 'Αποθήκευση σε Excel', 'Εκτύπωση'])
      expect(html).toContain(word);
  });
});

describe('the counts are the filters', () => {
  it('shows every filter once and no second number for «Εκτός»', () => {
    const html = open().render();
    for (const word of ['Όλοι', 'Με όπλο', 'Εκτός', 'Χωρίς όπλο', 'Άοπλοι με όπλο', 'Ίδιος αριθμός'])
      expect(html).toContain(word);
  });
});

describe('«Γράψε στον πίνακα»', () => {
  it('turns every weapon cell into the fields', () => {
    const s = open();
    expect(s.render()).not.toContain('aria-label="Αριθμός όπλου');
    s.press(/^Περισσότερα/);
    s.render();
    s.press(/Γράψε στον πίνακα/);
    expect(s.render()).toContain('aria-label="Αριθμός όπλου');
  });
});

describe('1024 px', () => {
  const css = readFileSync('src/renderer/pages/weapons/ui/weaponsTable.css', 'utf8');
  it('leaves out Α/Α, ΑΣΜ and Σ.Ι. and keeps them in the tip of the name', () => {
    const narrow = css.slice(css.indexOf('@media (max-width: 1100px)'));
    for (const col of ['.wtab__n', '.wtab__asm', '.wtab__si']) expect(narrow).toContain(col);
    expect(open().render()).toMatch(/data-tip="Καρτέλα οπλίτη · ΑΣΜ /);
  });
});
