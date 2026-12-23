// biome-ignore-all format: dense test code, one line per check
// ΦΕΚ step 4, absence (ν. 2287/1995, άρθρο 33): 6 or 15 days, the chain, the rows of «Λήξεις». Only made-up names.
import { describe, expect, it } from 'vitest';
import { fakeState } from './fixtures';
import { endsOf } from '../src/core/ends/ends';
import { END_KINDS, warnDaysFor, readEndDays } from '../src/core/ends/endDays';
import { absenceOn } from '../src/core/statuses/absenceLimit';
import { rowAction, whatText } from '../src/renderer/pages/ends/model/view';
import { endJobs } from '../src/renderer/pages/today/model/endJobs';
import type { AppState, Person, Status } from '../src/shared/domain';

const TODAY = '2026-12-23';
const st = (id: string, type: string, from: string, to: string, more: Partial<Status> = {}): Status => ({ id, pid: 1, type, from, to, ...more }) as Status;
const world = (statuses: Status[], p: Partial<Person> = { enlist: '2026-01-10' }): AppState => {
  const s = fakeState(4);
  s.people = s.people.map((x) => (x.id === 1 ? { ...x, essos: '', ...p } : x));
  s.statuses = statuses;
  return s;
};
const limit = (s: AppState) => absenceOn(s, s.people.find((p) => p.id === 1)!, TODAY);
const rows = (s: AppState) => endsOf(s, TODAY, 30).filter((r) => r.kind === 'absence');
const adk = (from: string, to = '2026-12-31') => st('k', 'ADK', from, to);

describe('όριο απουσίας', () => {
  it('6 μέρες: η 6η είναι το όριο', () => {
    expect(limit(world([adk('2026-12-18')]))).toMatchObject({ limit: 6, day: '2026-12-23', dayNo: 6 });
  });
  it('15 μέρες: νέος στρατιώτης, μετά από άδεια, μετά από απόσπαση, την ημέρα επιστροφής από κίνηση', () => {
    expect(limit(world([adk('2026-12-20')], { enlist: '2026-10-01' }))!.limit).toBe(15);
    expect(limit(world([adk('2026-12-20')], { enlist: '2026-09-20' }))!.limit).toBe(6);
    for (const before of [st('l', 'LEAVE', '2026-12-10', '2026-12-19'), st('a', 'APS', '2026-12-10', '2026-12-20')])
      expect(limit(world([before, adk('2026-12-20')]))!.limit).toBe(15);
    expect(limit(world([st('l', 'LEAVE', '2026-12-10', '2026-12-15'), adk('2026-12-20')]))!.limit).toBe(6);
    const moved = { enlist: '2026-01-10', moves: [{ id: 'm', dir: 'in' as const, why: 'ΕΠΙΣΤΡΟΦΗ', on: '2026-12-20', done: true }] };
    expect(limit(world([adk('2026-12-20')], moved))!.limit).toBe(15);
  });
  it('άγνωστη κατάταξη = 6', () => {
    expect(limit(world([adk('2026-12-20')], {}))!.limit).toBe(6);
  });
  it('αλυσίδα άγνοια + αδικαιολόγητη απουσία· λιποταξία όχι', () => {
    const chain = world([st('g', 'AGN', '2026-12-16', '2026-12-18'), adk('2026-12-19')]);
    expect(limit(chain)).toMatchObject({ first: '2026-12-16', day: '2026-12-21', dayNo: 8 });
    expect(limit(world([st('x', 'LIP', '2026-12-01', '2026-12-31')]))).toBeNull();
    expect(limit(world([adk('2026-12-01', '2026-12-10')]))).toBeNull();
  });
  it('γραμμή «6η μέρα» ό,τι κι αν λέει το «έως», μετά αργοπορημένη', () => {
    const [r] = rows(world([st('k', 'ADK', '2026-12-18', '2026-12-23')]));
    expect([whatText(r), r.day, r.late]).toEqual(['Απουσία · 6η μέρα, όριο του νόμου', '2026-12-23', false]);
    expect(rowAction(r)).toMatchObject({ t: 'person', id: 1, label: 'Άνοιξε' });
    const late = rows(world([adk('2026-12-15')]))[0];
    expect([whatText(late), late.late]).toEqual(['Απουσία · 9η μέρα, το όριο ήταν 20/12', true]);
    const job = endJobs([late], world([]).settings, { go: () => {} } as never).find((j) => j.key === 'endsLate')!;
    expect(job.sub).toContain('(Απουσία · 9η μέρα, το όριο ήταν 20/12)');
  });
  it('πρώτη στη σειρά της ίδιας μέρας, προεπιλογή 2 μέρες', () => {
    expect(END_KINDS[0]).toBe('absence');
    expect(warnDaysFor(readEndDays(undefined), 'absence')).toBe(2);
    const s = world([adk('2026-12-18')]);
    s.statuses.push({ id: 'z', pid: 2, type: 'LEAVE', from: '2026-12-20', to: '2026-12-23' } as Status);
    expect(endsOf(s, TODAY, 30).map((r) => r.kind)[0]).toBe('absence');
  });
  it('άλλοι αριθμοί και άδειο κουτί', () => {
    const s = world([adk('2026-12-18')]);
    s.settings = { ...s.settings, awayLimits: { abs: 10 } };
    expect(limit(s)!.limit).toBe(10);
    s.settings = { ...s.settings, awayLimits: { abs: null } };
    expect(limit(s)).toBeNull();
    expect(rows(s)).toEqual([]);
  });
});
