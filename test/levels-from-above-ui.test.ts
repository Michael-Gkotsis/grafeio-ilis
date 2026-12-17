// biome-ignore-all format: dense test code, one line per check
// L4.5: the card «Από τη Μονάδα» of Υπηρεσίες › Θέσεις (and the old card without those entries) and the soldier card.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { GuardScreen } from '../src/renderer/screens/guard';
import { dutyTab } from '../src/renderer/widgets/person-sheet/ui/DutyTab';
import { personSheetView } from '../src/renderer/widgets/person-sheet/model/view';
import { renderToStaticMarkup } from 'react-dom/server';
import type { SeatlessDuty } from '../src/core/model/records';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

let world: H.World;
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
});
const up: SeatlessDuty = { pid: 0, kind: 'th', x: 'un-1', l: 'ΥΠΗΡΕΣΙΑ 5 1ος α · Μονάδα', h: '08:00-10:00' };
const worldWith = (dutyLog: Record<string, SeatlessDuty[]>): H.World => ({ ...world, store: { ...world.store, state: { ...world.state, dutyLog } } });
const render = (w: H.World) => H.renderIn(w, 'guard', { guardDate: H.TODAY }, createElement(GuardScreen as ComponentType<object>, {}));
const rows = (html: string, cls: string) => (html.split('class="' + cls).length - 1);

describe('Υπηρεσίες › Θέσεις', () => {
  it('one plain and one entry from above: one row in each card', () => {
    const pid = world.state.people[0].id;
    const html = render(worldWith({ [H.TODAY]: [{ pid, kind: 'th' }, { ...up, pid }] }));
    expect(html).toContain('Υπηρεσίες χωρίς θέση (από Excel) · 1');
    expect(html).toContain('Από τη Μονάδα · 1');
    expect(html).toContain('Τις θέσεις αυτές τις βάζει η Μονάδα. Μετρούν στα σύνολα, στην ανάπαυση και στις αργίες.');
    expect(html).toContain('ΥΠΗΡΕΣΙΑ 5 1ος α · Μονάδα · 08:00-10:00');
    expect(rows(html, 'fromabove__row')).toBe(1);
    expect((html.match(/από τις υπηρεσίες χωρίς θέση/g) ?? []).length).toBe(1);
  });
  it('only an entry from above: no old card; none at all: no new markup', () => {
    const pid = world.state.people[0].id;
    const only = render(worldWith({ [H.TODAY]: [{ ...up, pid }] }));
    expect(only).toContain('Από τη Μονάδα · 1');
    expect(only).not.toContain('Υπηρεσίες χωρίς θέση');
    const none = render(worldWith({}));
    expect(none).not.toContain('fromabove');
    expect(none).not.toContain('Από τη Μονάδα');
  });
});

describe('soldier card', () => {
  it('an entry from above shows its words, not «χωρίς θέση (από Excel)»', () => {
    const p = world.state.people[0];
    const state = { ...world.state, guards: {}, dutyLog: { [H.TODAY]: [{ ...up, pid: p.id }] } };
    const view = personSheetView(state, p, p.id, H.TODAY, 600);
    const html = renderToStaticMarkup(createElement('div', null, dutyTab({ state } as never, view, p.id)));
    expect(html).toContain('ΥΠΗΡΕΣΙΑ 5 1ος α · Μονάδα · 08:00-10:00');
    expect(html).not.toContain('χωρίς θέση (από Excel)');
    const plain = { ...state, dutyLog: { [H.TODAY]: [{ pid: p.id, kind: 'th' as const }] } };
    const v2 = personSheetView(plain, p, p.id, H.TODAY, 600);
    expect(renderToStaticMarkup(createElement('div', null, dutyTab({ state: plain } as never, v2, p.id)))).toContain('χωρίς θέση (από Excel)');
  });
});
