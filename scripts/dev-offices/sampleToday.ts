// The state of today in a sample office: something of every kind is open, and the next days are filled.
//
// Purpose: `openToday`.
// Does NOT: make history (sampleDays.ts).
// Owner layer: scripts (dev tool only).
// Why: the first screen of a new sample office should have work to do.
// Covering test: test/dev-offices-sample.test.ts.
import { addDays, type ISODate } from '../../src/core/lib/dates';
import type { StatusCmd } from '../../src/core/duty/planChange';
import { run, type World } from './sampleRun';
import { freeMan, type Free } from './sampleFree';
import { FUTURE, penaltyBy } from './sampleDays';

/** A status of one free man, declared on day `said` (the app's today for it). */
function open(w: World, free: Free, offset: number, cmd: Omit<StatusCmd, 'pids'>, said: ISODate): void {
  const pid = freeMan(w, free, offset, cmd.from, cmd.open ? addDays(w.today, FUTURE) : (cmd.to ?? cmd.from));
  if (pid === null) return;
  run(w, { t: 'declare', cmd: { ...cmd, pids: [pid] } as StatusCmd }, said);
}

function statuses(w: World, free: Free): void {
  const d = w.today;
  const on = (n: number) => addDays(d, n);
  open(
    w,
    free,
    0,
    { type: 'LEAVE', kind: 'Κανονική', from: on(-3), to: on(1), fromTime: '14:00', toTime: '20:00' },
    on(-3),
  );
  const special = { type: 'LEAVE' as const, kind: 'Ειδική', from: d, to: on(4), fromTime: '13:00', toTime: '19:00' };
  open(w, free, 7, { ...special, dest: 'ΘΕΣΣΑΛΟΝΙΚΗ' }, d);
  open(w, free, 14, { type: 'NOS', from: on(-2), to: on(-2), open: true, note: '401 ΓΣΝΑ' }, on(-2));
  open(w, free, 21, { type: 'STEP', from: d, to: on(1) }, d);
  open(w, free, 28, { type: 'EY', from: on(-1), to: d, note: 'ΔΙΑΣΤΡΕΜΜΑ' }, on(-1));
  const pun = { type: 'PUN' as const, kind: 'Στέρηση εξόδου', from: on(1), to: on(3), on: d };
  open(w, free, 35, { ...pun, by: penaltyBy(w, 10), reason: 'ΑΚΑΤΑΣΤΑΣΙΑ ΘΑΛΑΜΟΥ' }, d);
  open(w, free, 42, { type: 'APS', from: on(-5), to: on(10), note: 'ΑΠΟΣΠΑΣΗ ΣΤΟ ΚΕΝ' }, on(-5));
}

/** Requests waiting for an answer. */
function requests(w: World, free: Free): void {
  const from = addDays(w.today, 8);
  const to = addDays(w.today, 12);
  for (const k of [0, 1, 2]) {
    const pid = freeMan(w, free, 49 + k * 3, w.today, to);
    if (pid === null) continue;
    const leave = k < 2 ? { leave: { type: 'LEAVE', kind: 'Κανονική', from, to } } : {};
    const text = k === 2 ? 'ΑΙΤΕΙΤΑΙ ΑΛΛΑΓΗ ΘΑΛΑΜΟΥ' : 'ΑΔΕΙΑ ΓΙΑ ΟΙΚΟΓΕΝΕΙΑΚΟΥΣ ΛΟΓΟΥΣ';
    run(w, { t: 'addRequest', req: { pid, date: w.today, text, ...leave } as never }, w.today);
    free.held.push({ pid, from: w.today, to });
  }
}

function notes(w: World): void {
  const d = w.today;
  const note = (n: Record<string, unknown>) => run(w, { t: 'addNote', note: n as never }, d);
  note({ text: 'Να σταλεί η κατάσταση ιματισμού στη διοίκηση', rem: d, remAt: '10:00', star: true });
  note({ text: 'Ραντεβού στο 401 ΓΣΝΑ για επανεξέταση', pids: [12], rem: addDays(d, 2) });
  note({ text: 'Παραλαβή νέων κρανών την Παρασκευή', cids: [w.s.cadreList[9].id] });
  note({ text: 'Έλεγχος οπλισμού από τον Διοικητή', rem: addDays(d, 1), remAt: '08:30' });
}

export function openToday(w: World, free: Free): void {
  statuses(w, free);
  requests(w, free);
  // one soldier leaves in two days
  const pid = freeMan(w, free, w.s.people.length - 3, w.today, addDays(w.today, FUTURE));
  const on = addDays(w.today, 2);
  if (pid !== null) {
    run(w, { t: 'leaveStrength', pids: [pid], on, at: '10:00', why: 'ΜΕΤΑΘΕΣΗ', where: 'ΑΛΛΗ ΜΟΝΑΔΑ' }, w.today);
    free.held.push({ pid, from: on, to: '9999-12-31' });
  }
  notes(w);
  // the seats of today and the next days, after today's news
  for (const d of Array.from({ length: FUTURE + 1 }, (_, k) => addDays(w.today, k)))
    run(w, { t: 'autofill', date: d }, d, w.today);
}
