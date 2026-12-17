// M2 (Michael 17/12): the job «Φεύγει σήμερα» and «Λήγει σήμερα» keeping only the ends of records.
import { describe, expect, it } from 'vitest';
import { departuresOn, holdsText, isDeparture } from '../src/core/ends/departures';
import { endsOf } from '../src/core/ends/ends';
import { endJobs } from '../src/renderer/pages/today/model/endJobs';
import { leavingTask } from '../src/renderer/pages/today/model/leavingTask';
import { postsOn } from '../src/core/duty/posts';
import type { AppState, Status } from '../src/shared/domain';
import type { Nav } from '../src/renderer/shared/model';
import { fakeState } from './fixtures';

const TODAY = '2027-01-25';
const opened: unknown[][] = [];
const nav = {
  go: () => {},
  openPerson: (...a: unknown[]) => opened.push(['person', ...a]),
  openCadre: (...a: unknown[]) => opened.push(['cadre', ...a]),
} as unknown as Nav;

function world(): AppState {
  const s = fakeState(6);
  const k = postsOn(s.settings, TODAY)[0].k;
  s.guards = { [TODAY]: { [k]: 2 }, '2027-01-26': { [k]: 2 } };
  s.people = s.people.map((p) =>
    p.id === 2 ? { ...p, moves: [{ id: 'm1', dir: 'out', why: 'ΜΕΤΑΘΕΣΗ', where: '2ος Λόχος', on: TODAY }] } : p,
  );
  s.statuses = [{ id: 's1', pid: 3, type: 'LEAVE', kind: 'Κανονική', from: '2027-01-20', to: TODAY } as Status];
  s.cadreList = [
    { id: 'c1', last: 'ΠΑΠΑΣ', first: 'Γ', rank: 'Λοχαγός', active: true, outOn: TODAY, outWhy: 'ΜΕΤΑΘΕΣΗ' } as never,
  ];
  return s;
}

describe('departuresOn', () => {
  it('lists the soldier with a planned out move and the cadre member, with the seats they hold', () => {
    const list = departuresOn(world(), TODAY);
    expect(list.map((d) => [d.who.cadre, d.who.id])).toEqual([
      [false, 2],
      [true, 'c1'],
    ]);
    expect(list[0]).toMatchObject({ seats: 2, why: 'ΜΕΤΑΘΕΣΗ · 2ος Λόχος' });
    expect(holdsText(list[0])).toBe('2 θέσεις υπηρεσίας');
    expect(holdsText(list[1])).toBe('τίποτα χρεωμένο');
  });
  it('nobody leaves on another day', () => {
    expect(departuresOn(world(), '2027-01-26')).toEqual([]);
  });
});

describe('the jobs', () => {
  const s = world();
  const rows = endsOf(s, TODAY, 5);
  it('«Φεύγει σήμερα» names who, what he holds, and its button opens the first card', () => {
    const [job] = leavingTask(s, TODAY, nav);
    expect(job).toMatchObject({ key: 'leavingToday', title: 'Φεύγει σήμερα: 2', btn: 'Άνοιξε την καρτέλα' });
    expect(job.sub).toContain('2 θέσεις υπηρεσίας');
    job.fn();
    expect(opened.at(-1)).toEqual(['person', 2, [2]]);
    expect(leavingTask({ ...s, people: [], cadreList: [] }, TODAY, nav)).toEqual([]);
  });
  it('«Λήγει σήμερα» keeps only the end of the leave, never a departure', () => {
    expect(rows.some(isDeparture)).toBe(true);
    const today = endJobs(rows, s.settings, nav).find((x) => x.key === 'endsToday');
    expect(today?.title).toContain('Λήγει σήμερα');
    expect(today?.sub).toContain('Κανονική');
    expect(today?.sub).not.toContain('Εκτός δύναμης');
    expect(today?.title).not.toContain('ΠΑΠΑΣ');
  });
});
