// Handlers: the duties of the cadre (the schedule of the month).
//
// Purpose: the handlers of `saveCadreDuty`, `deleteCadreDuty`, `setCadreDuties` and `setCadreDutyOf`.
// Does NOT: check who may do a duty (core/cadre/dutyEligible.ts warns, the screen asks for a cause) or fill the month.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/cadre and core/model.
// Why: ported from main (#344, 17/11). A duty that counts in a column of the ΗΚΑΙ makes the command touch the ΗΚΑΙ file.
// Covering test: test/cadre-duty-roster.test.ts.
import { dm } from '../../lib/dates';
import { HK } from '../../model/unit';
import type { AppState } from '../../model/state';
import type { CadreDuty } from '../../model/cadreRecord';
import { rankTxt } from '../../people/ranks';
import { cleanPerson, dutyCfgOf, serviceOf } from '../../cadre/dutyCfg';
import { nextCadrePid } from '../../duty/indexes';
import { postBy } from '../../duty/posts';
import type { CommandOf, Ctx, Result } from '../types';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const memberOf = (s: AppState, id: string) => {
  const x = s.cadreList.find((y) => y.id === id);
  if (!x) throw new Error('Δεν βρέθηκε το στέλεχος');
  return x;
};

/** Handler of the command `saveCadreDuty`: one duty of the schedule (with an id: a change). */
export function handleSaveCadreDuty(s: AppState, c: CommandOf<'saveCadreDuty'>, ctx: Ctx): Result {
  const d = c.duty;
  const x = memberOf(s, d.cid);
  const sv = serviceOf(dutyCfgOf(s.settings), d.svc);
  if (!sv) throw new Error('Δεν βρέθηκε η υπηρεσία (Ρυθμίσεις › Υπηρεσίες στελεχών)');
  if (!ISO.test(d.date)) throw new Error('Λάθος ημερομηνία');
  const list = s.cadreDuties || [];
  // the same member, the same service, the same day: it is replaced
  const old = d.id
    ? list.find((y) => y.id === d.id)
    : list.find((y) => y.date === d.date && y.svc === d.svc && y.cid === d.cid);
  const why = d.why?.trim();
  const duty: CadreDuty = {
    id: old?.id || 'd' + ctx.newId(),
    date: d.date,
    svc: d.svc,
    cid: d.cid,
    ...(d.auto ? { auto: true } : {}),
    ...(why ? { why } : {}),
  };
  return {
    state: { ...s, cadreDuties: old ? list.map((y) => (y === old ? duty : y)) : [...list, duty] },
    text:
      'Υπηρεσία στελέχους: ' +
      rankTxt(x) +
      ' ' +
      x.last +
      ', ' +
      sv.svc.name +
      ' ' +
      dm(d.date) +
      (why ? ' (' + why + ')' : ''),
    files: sv.svc.hkCol ? [HK()] : [],
  };
}
/** Handler of the command `deleteCadreDuty`. */
export function handleDeleteCadreDuty(s: AppState, c: CommandOf<'deleteCadreDuty'>): Result {
  const g = (s.cadreDuties || []).find((y) => y.id === c.id);
  if (!g) throw new Error('Δεν βρέθηκε η υπηρεσία');
  const x = s.cadreList.find((y) => y.id === g.cid);
  const sv = serviceOf(dutyCfgOf(s.settings), g.svc);
  return {
    state: { ...s, cadreDuties: (s.cadreDuties || []).filter((y) => y !== g) },
    text:
      'Διαγράφηκε υπηρεσία στελέχους' +
      (x ? ': ' + rankTxt(x) + ' ' + x.last : '') +
      ', ' +
      (sv?.svc.name || g.svc) +
      ' ' +
      dm(g.date),
    files: sv?.svc.hkCol ? [HK()] : [],
  };
}
/**
 * The posts of the «Μόνο στελέχη» services (Michael 24/11): written into the duties of the soldiers like a pick by hand, only into
 * empty posts; a member who has no seat number yet gets one. Returns the new calendar, the new list and the days that changed.
 */
function putSeats(s: AppState, seats: { date: string; k: string; cid: string }[]) {
  let guards = s.guards;
  let cadreList = s.cadreList;
  const days = new Set<string>();
  for (const x of seats) {
    const cd = cadreList.find((y) => y.id === x.cid);
    if (!cd || !postBy(s, x.k) || !ISO.test(x.date) || guards[x.date]?.[x.k]) continue;
    let pid = cd.pid;
    if (pid == null) {
      pid = nextCadrePid(cadreList);
      cadreList = cadreList.map((y) => (y === cd ? { ...cd, pid } : y));
    }
    guards = { ...guards, [x.date]: { ...(guards[x.date] || {}), [x.k]: pid } };
    days.add(x.date);
  }
  return { guards, cadreList, days };
}
/** Handler of the command `setCadreDuties`: many additions and deletions at once (the auto-fill). */
export function handleSetCadreDuties(s: AppState, c: CommandOf<'setCadreDuties'>, ctx: Ctx): Result {
  const dels = new Set(c.del);
  const list = (s.cadreDuties || []).filter((y) => !dels.has(y.id));
  const cfg = dutyCfgOf(s.settings);
  const ids = new Set(s.cadreList.map((y) => y.id));
  const adds: CadreDuty[] = [];
  for (const d of c.add) {
    const sv = serviceOf(cfg, d.svc);
    if (!sv || !ids.has(d.cid) || !ISO.test(d.date)) throw new Error('Λάθος υπηρεσία, στέλεχος ή ημερομηνία');
    const dup = [...list, ...adds].findIndex((y) => y.date === d.date && y.svc === d.svc && y.cid === d.cid);
    const why = d.why?.trim();
    const duty: CadreDuty = {
      id: 'd' + ctx.newId(),
      date: d.date,
      svc: d.svc,
      cid: d.cid,
      ...(d.auto ? { auto: true } : {}),
      ...(why ? { why } : {}),
    };
    if (dup >= 0 && dup < list.length) list[dup] = { ...duty, id: list[dup].id };
    else if (dup < 0) adds.push(duty);
  }
  const sd = putSeats(s, c.seats || []);
  if (!dels.size && !adds.length && !sd.days.size) throw new Error('Δεν υπάρχει αλλαγή');
  const hk = [
    ...c.add.map((d) => d.svc),
    ...(s.cadreDuties || []).filter((y) => dels.has(y.id)).map((y) => y.svc),
  ].some((id) => serviceOf(cfg, id)?.svc.hkCol);
  return {
    state: {
      ...s,
      cadreDuties: [...list, ...adds],
      ...(sd.days.size ? { guards: sd.guards, cadreList: sd.cadreList } : {}),
    },
    text: 'Υπηρεσίες στελεχών: ' + c.text,
    files: [...(hk || sd.days.size ? [HK()] : []), ...[...sd.days].sort().map((d) => 'Υπηρεσίες ' + dm(d))],
  };
}
/** Handler of the command `setCadreDutyOf`: the options of a member (null clears them). */
export function handleSetCadreDutyOf(s: AppState, c: CommandOf<'setCadreDutyOf'>): Result {
  const x = memberOf(s, c.cid);
  const p = c.person && cleanPerson(c.person);
  const rest = { ...(s.cadreDutyOf || {}) };
  if (p) rest[x.id] = p;
  else delete rest[x.id];
  return {
    state: { ...s, cadreDutyOf: rest },
    text: 'Στέλεχος: ' + rankTxt(x) + ' ' + x.last + ', στοιχεία υπηρεσιών' + (p ? '' : ' (καθαρίστηκαν)'),
    files: [],
  };
}
