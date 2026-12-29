// The weeks of history of a sample office: statuses, weapons, requests, leaving men, duties and exits, day by day.
//
// Purpose: `runDays` (from `start` to seven days after today).
// Does NOT: declare what is open today (sampleToday.ts).
// Owner layer: scripts (dev tool only).
// Why: a new office with history shows the lists, the fairness order and the history lines as in real use.
// Covering test: test/dev-offices-sample.test.ts.
import { addDays, daysBetween, type ISODate } from '../../src/core/lib/dates';
import { outBlock } from '../../src/core/duty/dutyCheck';
import { autoFill } from '../../src/core/cadre/dutyFill';
import type { StatusCmd } from '../../src/core/duty/planChange';
import { cadreTxt, hdAuto } from '../../src/core/forms/hd';
import { run, type World } from './sampleRun';
import { freeMan, type Free } from './sampleFree';

/** Days after today with the seats filled. */
export const FUTURE = 7;

const PENALTY_WHY = 'ΚΑΘΥΣΤΕΡΗΣΕ ΝΑ ΠΑΡΟΥΣΙΑΣΤΕΙ ΣΤΗΝ ΑΝΑΦΟΡΑ';

/** Declares a status for one free man; nothing when nobody is free. */
function declareFor(w: World, free: Free, offset: number, cmd: Omit<StatusCmd, 'pids'>, day: ISODate): void {
  const to = cmd.to ?? cmd.from;
  const pid = freeMan(w, free, offset, cmd.from, to);
  if (pid === null) return;
  run(w, { t: 'declare', cmd: { ...cmd, pids: [pid] } as StatusCmd }, day);
}

/** The line of a penalty: who gave it, from the cadre. */
export const penaltyBy = (w: World, i: number): string => {
  const c = w.s.cadreList[i];
  return `${c.rank} ${c.last} ${c.first}`;
};

function statuses(w: World, free: Free, d: ISODate, i: number): void {
  const at = (k: number) => i * 13 + k * 37;
  const types = ['EY', 'EA', 'EO', 'EARV'] as const;
  if (i % 4 === 1)
    declareFor(
      w,
      free,
      at(0),
      { type: 'LEAVE', kind: 'Κανονική', from: d, to: addDays(d, 3), fromTime: '14:00', toTime: '20:00' },
      d,
    );
  if (i % 3 === 0) declareFor(w, free, at(1), { type: types[i % 4], from: d, to: addDays(d, 2 + (i % 4)) }, d);
  if (i % 10 === 5) {
    const pun = { type: 'PUN' as const, kind: 'Περιορισμός', from: addDays(d, 1), to: addDays(d, 4), on: d };
    declareFor(w, free, at(2), { ...pun, by: penaltyBy(w, 7), reason: PENALTY_WHY }, d);
  }
  if (i % 12 === 7) declareFor(w, free, at(3), { type: 'SICK', from: d, to: addDays(d, 2) }, d);
  if (i === 9)
    declareFor(w, free, at(4), { type: 'HON', from: d, to: addDays(d, 2), fromTime: '13:00', toTime: '21:00' }, d);
}

/** Weapons go out for the range on Tuesday and Thursday and come back at noon. */
function range(w: World, free: Free, d: ISODate, i: number): void {
  const armed = [5, 6, 7, 8]
    .map((k) => freeMan(w, free, i * 13 + k * 37, d, d))
    .filter((id): id is number => id !== null && !!w.s.people.find((p) => p.id === id)?.weapon);
  if (!armed.length) return;
  run(w, { t: 'weaponOut', pids: [...new Set(armed)], reason: 'ΕΚΠ', day: d, time: '07:30' }, d);
  const open = w.s.weaponLog.filter((m) => !m.inDay).map((m) => m.id);
  if (open.length) run(w, { t: 'weaponIn', ids: open, day: d, time: '13:15' }, d);
}

/** One request each Monday, answered on Wednesday. */
function requests(w: World, free: Free, d: ISODate, i: number, weekday: number): void {
  if (weekday === 1) {
    const from = addDays(d, 4);
    const to = addDays(d, 6);
    const pid = freeMan(w, free, i * 13 + 9 * 37, d, to);
    if (pid !== null) {
      const leave = { type: 'LEAVE' as const, kind: 'Κανονική', from, to };
      run(w, { t: 'addRequest', req: { pid, date: d, text: 'ΓΙΑ ΟΙΚΟΓΕΝΕΙΑΚΟΥΣ ΛΟΓΟΥΣ', leave } as never }, d);
      free.held.push({ pid, from: d, to });
    }
  }
  if (weekday !== 3) return;
  const r = w.s.requests.find((x) => x.leave && !x.decision);
  if (r) run(w, { t: 'decideRequest', id: r.id, ok: i % 14 !== 10, fromTime: '14:00' }, d);
}

/** Exits: weekends for many, Wednesday and Thursday for the rooms of the rule. */
function exits(w: World, d: ISODate, i: number, weekday: number): void {
  if (![6, 0, 3, 4].includes(weekday)) return;
  const rooms = weekday === 3 ? [1, 2, 3, 4] : weekday === 4 ? [5, 6, 7, 8] : null;
  const free = w.s.people.filter(
    (p) => p.active && (!rooms || (!!p.room && rooms.includes(p.room))) && !outBlock(w.s, d, p.id),
  );
  const share = weekday === 6 || weekday === 0 ? 55 : 35;
  const changes = free
    .filter((_, k) => (k * 7 + i) % 100 < share)
    .map((p) => ({ pid: p.id, from: null, to: (p.dn && weekday === 6 ? 'DN' : 'OUT') as 'DN' | 'OUT' }));
  if (changes.length) run(w, { t: 'outs', date: d, changes }, d);
}

/** The duties of the cadre for the month of `d`. */
function cadreMonth(w: World, d: ISODate, shown: ISODate): void {
  const month = d.slice(0, 7);
  const f = autoFill(w.s, month);
  if (!f.add.length && !f.seats?.length) return;
  const cmd = { t: 'setCadreDuties', add: f.add, del: [], ...(f.seats?.length ? { seats: f.seats } : {}) };
  run(w, { ...cmd, text: 'Αυτόματη συμπλήρωση ' + month } as never, d, shown);
}

/** The Ημερήσια Διαταγή of the day as it was issued, with the two names the clerk writes. */
function dailyOrder(w: World, d: ISODate, i: number): void {
  const officers = w.s.cadreList.slice(1, 6).map(cadreTxt);
  const doc = hdAuto(w.s, d);
  const dn = officers[i % officers.length];
  const ilxos = officers[Math.floor(i / 7) % officers.length];
  run(w, { t: 'setHd', date: d, doc: { ...doc, dn: doc.dn || dn, ilxos: doc.ilxos || ilxos } }, d);
}

function pastDay(w: World, free: Free, d: ISODate, i: number): void {
  const weekday = new Date(d + 'T12:00:00Z').getUTCDay();
  statuses(w, free, d, i);
  if (weekday === 2 || weekday === 4) range(w, free, d, i);
  requests(w, free, d, i, weekday);
  if (i === 35) {
    const pid = w.s.people[w.s.people.length - 4].id;
    run(
      w,
      { t: 'leaveStrength', pids: [pid], on: d, at: '09:00', why: 'ΜΕΤΑΘΕΣΗ', where: '1ο ΣΤΡΑΤΟΠΕΔΟ', unassign: true },
      d,
    );
  }
  run(w, { t: 'autofill', date: d }, d);
  dailyOrder(w, d, i);
  exits(w, d, i, weekday);
  if (weekday === 5) run(w, { t: 'printed', date: d, at: '07:40', files: ['ΦΡΟΥΡΑ'] }, d);
}

export function runDays(w: World, free: Free): void {
  const past = daysBetween(w.start, w.today) - 1;
  for (const i of Array.from({ length: past + FUTURE + 1 }, (_, n) => n)) {
    const d = addDays(w.start, i);
    const done = i <= past;
    if (i === 0 || d.endsWith('-01')) cadreMonth(w, d, done ? d : w.today);
    if (done) pastDay(w, free, d, i);
  }
}
