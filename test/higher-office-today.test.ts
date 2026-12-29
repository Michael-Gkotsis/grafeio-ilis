// @vitest-environment jsdom
// Higher office, step 1: «Σήμερα» of all offices has the own office's jobs and can send its package.
//
// Purpose: the job list and the card of the office above on the total, the send from there through the guard, the same
//   list with nothing of the own office to do, and no jobs on «<office> · όλο».
// Does NOT: test the job makers (screens-main, levels-screens) or the package (levels-relay).
// Covering: pages/today/ui/OwnJobs.tsx, app/OwnToday.tsx, app/ScreenSlot.tsx.
import { afterEach, describe, expect, it } from 'vitest';
import type { OrgFile } from '../src/core/org';
import { type Opened, openApp } from './support/higher-office';

let app: Opened | null = null;
afterEach(() => {
  app?.close();
  app = null;
});

const withParent = (o: OrgFile): OrgFile => ({
  ...o,
  parent: { id: 'up', level: 'brigade', name: 'Ταξιαρχία Δοκιμής' },
});
const total = () => app!.until(() => app!.text('.main').includes('Οι δουλειές της μέρας') && !!document.querySelector('.ut'), 'the total with the jobs');

describe('the jobs of the own office on the total', () => {
  it('has the package job and the card of the office above, and sends from there', async () => {
    app = await openApp({ org: withParent });
    await total();
    const main = app.text('.main');
    expect(main).toContain('Προς την Ταξιαρχία');
    expect(main.indexOf('Οι δουλειές της μέρας')).toBeLessThan(main.indexOf('Σύνολο'));
    await app.press('Στείλε', '.main');
    await app.until(() => !!document.querySelector('[role=dialog]'), 'the send dialog');
    await app.press('USB', '[role=dialog]');
    await app.until(() => app!.calls.some((c) => c.name === 'orgSend'), 'the send');
    expect(app.calls.find((c) => c.name === 'orgSend')!.guarded).toBe(false);
    expect(app.blocked).toEqual([]);
  });
  it('has no card of an office above when there is none, and no job of persons on an empty office', async () => {
    app = await openApp({ emptyOffice: true });
    await total();
    expect(app.text('.main')).not.toContain('Προς τη');
    const rows = [...document.querySelectorAll('.main ol.tasks > li:not(.tasks__fold)')].map((r) => r.textContent);
    // what `todayJobs` still gives with no person at all: the offices below, the USB copy and the seats of the default
    // duties (a new office has them), so those two «κενές θέσεις» jobs show on a higher office that keeps no duties
    const starts = ['Συγκρούσεις', 'Αντίγραφο σε USB', 'Υπηρεσίες αύριο', 'Φρουρά σήμερα'];
    expect(rows.filter((r) => !starts.some((w) => (r ?? '').includes(w)))).toEqual([]);
  });
});
