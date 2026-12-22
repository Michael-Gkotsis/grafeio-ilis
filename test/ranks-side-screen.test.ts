// PR 3 «Μετρά ως»: the two rank lists of Ρυθμίσεις › Λίστες draw the choice in its own column. Fake names only.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { ListsCard } from '../src/renderer/pages/settings';
import * as H from './support/screens-harness';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

let world: H.World;
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
});

const list = (id: string) => H.renderIn(world, 'templates', { tab: 'lists', list: id }, createElement(ListsCard));
/** The closed choice box «Μετρά ως» of one rank, or undefined when the row has none. */
const select = (html: string, rank: string) =>
  new RegExp(`<button aria-label="Μετρά ως: ${rank}"[^>]*>.*?</button>`, 's').exec(html)?.[0];
const chosen = (box: string) => /class="ui-dd__v">\s*(\S+)\s*</.exec(box)?.[1];

describe('«Μετρά ως» in the rank lists', () => {
  it('names the columns once', () => {
    const html = list('cadreRanks');
    expect(html.match(/lrank--head/g)).toHaveLength(1);
    expect(html).toMatch(/<span>\s*Μετρά ως\s*<\/span>/);
  });
  it('an officer rank and an NCO rank start on the group of their ΗΚΑΙ row', () => {
    const html = list('cadreRanks');
    expect(chosen(select(html, 'ΙΛΧΟΣ')!)).toBe('Αξιωματικός');
    expect(chosen(select(html, 'ΑΝΘΣΤΗΣ Α΄')!)).toBe('Αξιωματικός');
    expect(chosen(select(html, 'ΛΧΙΑΣ')!)).toBe('Οπλίτης');
    expect(select(html, 'ΙΛΧΟΣ')).not.toContain('disabled');
  });
  it('a soldier row is shown as οπλίτης and closed, in both lists', () => {
    for (const id of ['soldierRanks', 'cadreRanks']) {
      const sel = select(list(id), 'ΣΤΡ')!;
      expect(sel).toContain('disabled');
      expect(chosen(sel)).toBe('Οπλίτης');
    }
    expect(chosen(select(list('soldierRanks'), 'ΔΕΑ')!)).toBe('Αξιωματικός');
  });
  it('a stored choice is what the select shows', () => {
    const s = world.state;
    const stored = { ...s.settings.lists, rankSide: { 'ΑΝΘΣΤΗΣ Α΄': 'nco' as const } };
    const state = { ...s, settings: { ...s.settings, lists: stored } };
    const html = H.renderIn(
      { ...world, state, store: { ...world.store, state } },
      'templates',
      { tab: 'lists', list: 'cadreRanks' },
      createElement(ListsCard),
    );
    expect(chosen(select(html, 'ΑΝΘΣΤΗΣ Α΄')!)).toBe('Οπλίτης');
    expect(chosen(select(html, 'ΑΝΘΣΤΗΣ Β΄')!)).toBe('Αξιωματικός');
  });
});
