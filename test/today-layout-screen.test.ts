// «Σήμερα» with a stored layout: order, sizes, tiles, the small widget and the line for hidden urgent work. With no stored
// page the screen is the one of the snapshots (test/screens-main.test.ts).
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { textsOf } from './support/leak';
import type { TodayPage } from '../src/core/model/todayPage';
import { todayJobs } from '../src/renderer/pages/today/model/jobs';
import { useToday } from '../src/renderer/pages/today/model/useToday';
import type { TodayTask } from '../src/renderer/pages/today/model/view';
import { DRAW } from '../src/renderer/pages/today/ui/widgets';
import { TodayScreen } from '../src/renderer/screens/today';
import { JOB_KINDS, WIDGETS } from '../src/renderer/shared/lib/todayWidgets';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

let world: H.World;
beforeAll(async () => {
  H.installBrowserStubs();
  H.freezeClock();
  H.quietKnownWarnings();
  world = await H.makeWorld();
});

const worldWith = (todayPage: unknown): H.World => {
  const settings = { ...world.state.settings, todayPage: todayPage as TodayPage };
  const state = { ...world.state, settings };
  return { ...world, state, store: { ...world.store, state } };
};
const screen = (w: H.World) => H.renderIn(w, 'home', {}, createElement(TodayScreen as ComponentType));
const page = (todayPage: unknown) => screen(worldWith(todayPage));
/** The size class of each cell of the grid, in order. */
const cells = (html: string) => [...html.matchAll(/class="tw__w tw__w--(\w)[" ]/g)].map((m) => m[1]);
const at = (text: string, ...words: string[]) => words.map((w) => text.indexOf(w));

/** The jobs the screen would list, each with its kind. */
function jobsOf(w: H.World): TodayTask[] {
  let jobs: TodayTask[] = [];
  const Probe = () => {
    const t = useToday();
    const input = { ownOrg: null, org: null, sentAt: undefined, clashes: [], deskFull: false, fromAbove: [] };
    const props = { incoming: [], answers: [], waiting: [] };
    const rest = { made: [], madeDays: undefined, round: {}, others: [], send() {} };
    jobs = todayJobs({ ...input, ...rest, t, ro: false, props });
    return null;
  };
  H.renderIn(w, 'home', {}, createElement(Probe));
  return jobs;
}

describe('with no stored page', () => {
  it('a setting that is no page changes nothing', () => {
    const plain = screen(world);
    expect(page(undefined)).toBe(plain);
    expect(page({ w: 'x' })).toBe(plain);
    expect(plain).not.toContain('tw__w');
  });
});

describe('with a stored page', () => {
  it('draws the chosen widgets in order and in their sizes', () => {
    const html = page({ w: [{ id: 'jobs' }, { id: 'away', size: 'm' }, { id: 'do', size: 'l' }] });
    expect(cells(html)).toEqual(['l', 'm', 'l']);
    const [jobs, away, tiles] = at(html, 'Οι δουλειές της μέρας', 'Απόντες σήμερα', 'Κάνε κάτι τώρα');
    expect([jobs >= 0, away > jobs, tiles > away]).toEqual([true, true, true]);
    expect(html).not.toContain('Ποιοι γυρίζουν');
  });
  it('opens a page that a newer version wrote, without what it does not know', () => {
    const html = page({
      w: [
        { id: 'later', size: 'xxl' },
        { id: 'jobs', tiles: ['x'] },
      ],
      offJobs: ['later'],
    });
    expect(cells(html)).toEqual(['l']);
    expect(html).toContain('Οι δουλειές της μέρας');
  });
  it('gives each widget its card', () => {
    expect(Object.keys(DRAW).sort()).toEqual(WIDGETS.map((w) => w.id).sort());
    const html = page({ w: WIDGETS.map((w) => ({ id: w.id })) });
    expect(textsOf(html)).toContain('Λήγουν');
    expect(textsOf(html)).toContain('Κωλυόμενοι');
  });
  it('shows the chosen tiles in the chosen order, also more than four', () => {
    const html = page({ w: [{ id: 'do', tiles: ['cduty', 'arms', 'guard', 'hkai', 'outs'] }] });
    const places = at(html, 'Υπηρεσίες στελεχών', 'Έξοδος και επιστροφή όπλων', 'Εξοδούχοι σήμερα');
    expect(places.every((p, i) => p >= 0 && (i === 0 || p > places[i - 1]))).toBe(true);
    expect(html).not.toContain('Τα χαρτιά της μέρας');
  });
  it('shows only the chosen boxes of «Η Ίλη τώρα»', () => {
    const text = textsOf(page({ w: [{ id: 'now', tiles: ['away', 'dyn'] }] }));
    expect(text.indexOf('Απόντες')).toBeGreaterThanOrEqual(0);
    expect(text).toMatch(/Απόντες[\s\S]*Δύναμη/);
    expect(text).not.toContain('Παρόντες');
  });
  it('draws the small size as a number and a title that opens the page', () => {
    const html = page({ w: ['away', 'kol', 'backs', 'ends'].map((id) => ({ id, size: 's' })) });
    expect(cells(html)).toEqual(['s', 's', 's', 's']);
    expect(html.match(/<button type="button" class="tw__small">/g)).toHaveLength(4);
    expect(html.match(/class="tw__n">/g)).toHaveLength(4);
    const closed = worldWith({ w: [{ id: 'backs', size: 's' }] });
    closed.state.settings.hide = ['@2', 'outs'];
    expect(screen(closed)).toContain('tw__small tw__small--static');
  });
});

describe('the jobs', () => {
  it('each have a kind of the list', () => {
    const kinds: string[] = JOB_KINDS.map((k) => k.id);
    const jobs = jobsOf(world);
    expect(jobs.length).toBeGreaterThan(2);
    expect(jobs.filter((j) => !kinds.includes(j.kind))).toEqual([]);
  });
  it('of a kind that is off leave the list; the urgent ones are said in a line with their button', () => {
    const urgent = jobsOf(world).filter((j) => j.urgent);
    expect(urgent.length).toBeGreaterThan(0);
    const offJobs = [...new Set(urgent.map((j) => j.kind))];
    const line = 'Κρυμμένη δουλειά που βιάζεται';
    expect(page({ w: [{ id: 'jobs' }] })).not.toContain(line);
    const off = page({ w: [{ id: 'jobs' }], offJobs });
    expect(off).toContain(line);
    expect(textsOf(off)).toContain(urgent[0].btn);
    // no job list on the page: the same line
    expect(page({ w: [{ id: 'away' }] })).toContain(line);
  });
});
