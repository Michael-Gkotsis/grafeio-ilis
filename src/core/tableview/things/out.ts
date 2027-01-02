// The records of «Έξοδος»: one exit of one soldier on one day of the period.
//
// Purpose: `OUT` = columns and records, with the automatic exit holders when the setting is on (`withAutoOuts`).
// Does NOT: write anything; show a remark or other free text.
// Owner layer: core/tableview/things (pure).
// Why: a day of «Εξοδούχοι» lists each man once, so one (day, man) is one record.
// Covering test: test/tableview-things.test.ts.
import { soldierOn } from '../../people/strengthDay';
import { personMap } from '../../duty/indexes';
import { withAutoOuts } from '../../outs/autoOut';
import { dayTimes } from '../../outs/dayTimes';
import { TYPES, type Status } from '../../model/status';
import type { AppState } from '../../model/state';
import { live } from '../../people/kinds';
import { PAGE } from '../columnsMeta';
import { daysIn } from '../period';
import { dateCol, setCol, source, textCol, type Words } from './make';
import { soldierOwnCols } from './ownCols';
import { soldierCols, type SoldierRec } from './people';
import type { ThingCol, ThingCtx } from './types';

interface OutRec extends SoldierRec {
  day: string;
  word: string;
  from: string | null;
  to: string | null;
  auto: boolean;
}

const w = (id: string, name: string, means: string, how: string): Words => ({
  id: 'out.' + id,
  name,
  section: 'Έξοδος',
  means,
  how,
  page: PAGE.outs,
});

/** The exit record of each man on `d` (the last one wins, as on «Εξοδούχοι»). */
function exitsOn(s: AppState, d: string): Map<number, Status> {
  const covering = live(withAutoOuts(s, d)).filter((x) => TYPES[x.type].cat === 'out' && x.from <= d && d <= x.to);
  return new Map(covering.map((x) => [x.pid, x]));
}

function items({ s, from, to }: ThingCtx): OutRec[] {
  const pm = personMap(s.people);
  return daysIn(from, to).flatMap((d) => {
    const times = dayTimes(s, d);
    return [...exitsOn(s, d)].flatMap(([pid, st]): OutRec[] => {
      const p = pm.get(pid);
      if (!p || !soldierOn(s, p, d)) return [];
      const dn = st.type === 'DN';
      return [
        {
          key: d + '|' + pid,
          label: (p.last + ' ' + p.first).trim(),
          pid,
          p,
          day: d,
          word: dn ? 'ΔΝ' : 'Έξοδος',
          from: st.fromTime || times.out || null,
          to: st.toTime || (dn ? times.backDn : times.backOut) || null,
          auto: !!st.auto,
        },
      ];
    });
  });
}

const cols = (s: AppState): ThingCol<OutRec>[] => [
  dateCol('out', w('day', 'Μέρα', 'Η μέρα της εξόδου', 'Η μέρα της εγγραφής'), (r) => r.day),
  textCol('out', w('kind', 'Είδος', 'Έξοδος ή διανυκτέρευση (ΔΝ)', 'Από την εγγραφή της μέρας'), (r) => r.word, true),
  textCol(
    'out',
    w('from', 'Ώρα εξόδου', 'Η ώρα που βγαίνει', 'Η ώρα της εγγραφής, αλλιώς η ώρα εξόδου της μέρας'),
    (r) => r.from,
    true,
  ),
  textCol(
    'out',
    w('to', 'Ώρα επιστροφής', 'Η ώρα που πρέπει να γυρίσει', 'Η ώρα της εγγραφής, αλλιώς η ώρα της μέρας'),
    (r) => r.to,
    true,
  ),
  setCol(
    'out',
    {
      ...w('auto', 'Αυτόματη', 'Την έβαλε η εφαρμογή, δεν την έγραψε κάποιος', 'Από τους «Αυτόματους εξοδούχους»'),
      steps: true,
    },
    (r) => r.auto,
  ),
  ...soldierCols<OutRec>('out', s),
  ...soldierOwnCols<OutRec>('out', s),
];

/** «Έξοδος». */
export const OUT_THING = source<OutRec>('out', cols, items);
