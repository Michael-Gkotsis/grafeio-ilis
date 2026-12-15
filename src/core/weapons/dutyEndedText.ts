// The words about weapons that did not come back from a duty that ended (PR 2.22b, sim finding P-112 d).
//
// Purpose: `backDutyText` (the history line), `endedBannerTitle` («Οπλισμός» banner), `endedJobTitle` («Σήμερα» job),
//   `endedWho` (the men of the banner details).
// Does NOT: find the moves (dutyEnded.ts) or draw anything.
// Owner layer: core/weapons (no fs, no Electron, no React). Why: the banner, the job and the history use ONE wording.
// Covering test: test/pr222b-duty-weapons-back.test.ts.
import { dm } from '../lib/dates';
import { shortName, type Person } from '../model/person';
import type { EndedMove } from './dutyEnded';

/** «όπλο» or «όπλα» for `n`. */
const weapons = (n: number) => (n === 1 ? 'όπλο' : 'όπλα');

/** «Α, Β, Γ και 2 ακόμα»: up to 3 names, then the rest as a count. */
export const namesUpTo3 = (names: string[]) =>
  names.slice(0, 3).join(', ') + (names.length > 3 ? ' και ' + (names.length - 3) + ' ακόμα' : '');

/** History line of `backDutyWeapons`: «Γύρισαν όπλα από υπηρεσία που έληξε (ΣΚΟΠΙΑ): Α, Β, Γ και 2 ακόμα». */
export const backDutyText = (duties: string[], names: string[]) =>
  'Γύρισαν όπλα από υπηρεσία που έληξε (' + [...new Set(duties)].join(', ') + '): ' + namesUpTo3(names);

/**
 * Banner title at the top of «Κινήσεις»: «2 όπλα βγήκαν για υπηρεσία που έληξε (ΣΚΟΠΙΑ, 22/12 13:00).»
 * With several duties the first duty (the oldest exit) is named and the rest are counted in the details.
 */
export const endedBannerTitle = (list: EndedMove[]) => {
  const x = list[0];
  const last = list.reduce((a, b) => (b.endDay + b.endTime > a.endDay + a.endTime ? b : a), x);
  const duties = [...new Set(list.map((e) => e.duty))];
  return (
    list.length +
    ' ' +
    weapons(list.length) +
    ' βγήκαν για υπηρεσία που έληξε (' +
    (duties.length === 1 ? duties[0] : duties.slice(0, 2).join(', ') + (duties.length > 2 ? '…' : '')) +
    ', ' +
    dm(last.endDay) +
    ' ' +
    last.endTime +
    ').'
  );
};

/** Job title of «Σήμερα»: «5 όπλα δεν γύρισαν από υπηρεσία που έληξε». */
export const endedJobTitle = (n: number) => n + ' ' + weapons(n) + ' δεν γύρισαν από υπηρεσία που έληξε';

/** One line of the details: «ΑΛΦΑ Α. · ΣΚΟΠΙΑ · όπλο 100001 · έληξε 22/12 13:00». */
export const endedWho = (e: EndedMove, pm: ReadonlyMap<number, Person>) => {
  const p = pm.get(e.move.pid);
  return (
    (p ? shortName(p) : '?') +
    ' · ' +
    e.duty +
    ' · όπλο ' +
    e.move.weapon +
    ' · έληξε ' +
    dm(e.endDay) +
    ' ' +
    e.endTime
  );
};
