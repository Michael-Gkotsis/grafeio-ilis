// @vitest-environment jsdom
// Higher office, step 1b: an office with offices below that keeps no duties is not asked to fill any.
//
// Purpose: the rule `dutiesKept`, the jobs it takes out of `dayJobs`, and the job list of the total with and without a seat.
// Does NOT: test how empty seats are counted (screens-main, pr29-today-jobs).
// Covering: pages/today/model/{dutiesKept,dayJobs,useToday}.ts.
import { afterEach, describe, expect, it } from 'vitest';
import { emptyState } from '../src/core/model/state';
import { dayJobs } from '../src/renderer/pages/today/model/dayJobs';
import { dutiesKept } from '../src/renderer/pages/today/model/dutiesKept';
import type { Nav } from '../src/renderer/shared/model';
import { type Opened, openApp } from './support/higher-office';

let app: Opened | null = null;
afterEach(() => {
  app?.close();
  app = null;
});

const seated = { guards: { '2026-01-05': { '1a': 3 } }, cadreDuties: [{ date: '2026-01-05', svc: 'a', cid: 1 }] };

describe('dutiesKept', () => {
  it('asks an office with nothing below as before', () => {
    expect(dutiesKept({ guards: {} }, 0)).toEqual({ guard: true, cadre: true });
  });
  it('asks a higher office only for the duties it has ever filled', () => {
    expect(dutiesKept({ guards: {} }, 2)).toEqual({ guard: false, cadre: false });
    expect(dutiesKept({ guards: { '2026-01-05': {} }, cadreDuties: [] }, 2)).toEqual({ guard: false, cadre: false });
    expect(dutiesKept(seated as never, 2)).toEqual({ guard: true, cadre: true });
  });
});

describe('the Friday papers', () => {
  it('leave the duties out when the office keeps none', () => {
    const at = (keeps: { guard: boolean; cadre: boolean }) =>
      dayJobs({
        state: emptyState(),
        today: '2027-01-01',
        nowMin: 0,
        made: [],
        nav: { go() {} } as unknown as Nav,
        keeps,
      });
    const sub = (guard: boolean) => at({ guard, cadre: guard }).find((t) => t.key === 'weekend')?.sub ?? '';
    expect(sub(true)).toContain('Υπηρεσίες');
    expect(sub(false)).not.toContain('Υπηρεσίες');
    expect(at({ guard: false, cadre: false }).map((t) => t.key)).not.toContain('guardToday');
  });
});

const jobs = async () => {
  await app!.until(
    () => !!document.querySelector('.ut') && app!.text('.main').includes('Οι δουλειές της μέρας'),
    'the jobs',
  );
  return app!.text('.main ol.tasks');
};

describe('the jobs of the total', () => {
  it('has no duty job when nobody was ever on a seat', async () => {
    app = await openApp({ emptyOffice: true });
    const list = await jobs();
    expect(list).not.toContain('Υπηρεσίες αύριο');
    expect(list).not.toContain('Φρουρά σήμερα');
  });
  it('has it once somebody is on a seat of its own', async () => {
    app = await openApp({
      api: (mock) => ({
        boot: async () => ({ ...(await mock.boot()), state: { ...emptyState(), ...(seated as object) }, audit: [] }),
      }),
    });
    expect(await jobs()).toContain('Υπηρεσίες αύριο');
  });
});
