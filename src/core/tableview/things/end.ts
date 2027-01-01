// The records of «Λήξη»: a row of the page «Λήξεις», one record for each of its people.
//
// Purpose: `END` = columns and records, from `endsOf`.
// Does NOT: find the ends (core/ends does).
// Owner layer: core/tableview/things (pure).
// Why: the same rows as «Λήξεις»: from today on, and the late ones when the period holds today.
// Covering test: test/tableview-things-more.test.ts.
import { dayOrd, dow } from '../../lib/dates';
import { cadrePageOf } from '../../cadre/cadrePage';
import { cadreStatusOf } from '../../cadre/cadre';
import { endsOf } from '../../ends/ends';
import { END_KIND_ROW } from '../../ends/endDays';
import type { EndRow, EndWho } from '../../ends/types';
import { personMap } from '../../duty/indexes';
import type { AppState } from '../../model/state';
import { PAGE } from '../columnsMeta';
import { dateCol, numCol, setCol, source, textCol, type Words } from './make';
import { soldierOwnCols } from './ownCols';
import { soldierCols, type SoldierRec } from './people';
import type { ThingCol, ThingCtx } from './types';
import { WEEKDAYS } from './weekdays';

interface EndRec extends SoldierRec {
  row: EndRow;
  who: EndWho | null;
}

const w = (id: string, name: string, means: string, how: string): Words => ({
  id: 'end.' + id,
  name,
  section: 'Λήξη',
  means,
  how,
  page: PAGE.ends,
});
const FROM_PAGE = 'Όπως στη σελίδα «Λήξεις»';

/** The words of `when.skip` that leave a row out: its kind, or its kind of cadre absence. */
function skipped(s: AppState, r: EndRow, skip: ReadonlySet<string>): boolean {
  if (skip.has('end:' + r.kind)) return true;
  const id = r.refs.flatMap((x) => (x.t === 'cadreAbs' ? [x.id] : []))[0];
  const abs = id !== undefined && (s.cadreAbs || []).find((a) => a.id === id);
  const lists = s.settings.lists;
  return !!abs && skip.has('end:cadre:' + cadrePageOf(cadreStatusOf(abs, lists).col, lists));
}

const whoSkipped = (x: EndWho | null, skip: ReadonlySet<string>): boolean => skip.has(x?.cadre ? 'side:c' : 'side:p');

function items({ s, when, from, to }: ThingCtx): EndRec[] {
  const today = when.today;
  const now = from <= today && today <= to;
  const skip = new Set(when.skip || []);
  const pm = personMap(s.people);
  const rows = endsOf(s, today, Math.max(0, dayOrd(to) - dayOrd(today))).filter(
    (r) => (r.late ? now : r.day >= from && r.day <= to && r.day >= today) && !skipped(s, r, skip),
  );
  return rows.flatMap((row) =>
    (row.who.length ? row.who : [null])
      .filter((x) => !whoSkipped(x, skip))
      .map((who): EndRec => {
        const p = who && !who.cadre ? pm.get(who.id as number) : undefined;
        const c = who?.cadre ? (s.cadreList || []).find((m) => m.id === who.id) : undefined;
        const full = p || c;
        return {
          key: who ? row.key + '|' + (who.cadre ? 'c' : 'p') + who.id : row.key,
          label: full ? (full.last + ' ' + full.first).trim() : who?.name || row.whoText || row.what,
          ...(p ? { pid: p.id, p } : {}),
          ...(c ? { cid: c.id } : {}),
          row,
          who,
        };
      }),
  );
}

const cols = (s: AppState): ThingCol<EndRec>[] => [
  textCol('end', w('what', 'Λήξη', 'Τι λήγει', FROM_PAGE), (r) => r.row.what, true),
  textCol(
    'end',
    w('kind', 'Είδος', 'Άδεια, ιατρικό, ποινή, κίνηση ή άλλο', FROM_PAGE),
    (r) => END_KIND_ROW[r.row.kind],
    true,
  ),
  dateCol('end', w('day', 'Μέρα λήξης', 'Η τελευταία μέρα', FROM_PAGE), (r) => r.row.day),
  textCol(
    'end',
    w('dow', 'Ημέρα εβδομάδας', 'Η μέρα της εβδομάδας', 'Από τη μέρα λήξης'),
    (r) => WEEKDAYS[dow(r.row.day)] ?? null,
    true,
  ),
  numCol(
    'end',
    { ...w('left', 'Μέρες ως τη λήξη', 'Πόσες μέρες μένουν από σήμερα', 'Αρνητικό = έληξε'), now: true },
    (r) => r.row.daysLeft,
    { add: false, signed: true },
  ),
  numCol('end', w('warn', 'Μέρες ειδοποίησης', 'Πόσες μέρες πριν ειδοποιεί', FROM_PAGE), (r) => r.row.warnDays, {
    add: false,
  }),
  setCol('end', w('soon', 'Σε ειδοποίηση', 'Μπήκε στις μέρες ειδοποίησης', FROM_PAGE), (r) => r.row.step > 0),
  setCol('end', w('late', 'Καθυστερεί', 'Έληξε και θέλει απάντηση', FROM_PAGE), (r) => r.row.late),
  textCol(
    'end',
    w('who', 'Στρατιώτης ή στέλεχος', 'Ποιους αφορά η λήξη', FROM_PAGE),
    (r) => (r.who ? (r.who.cadre ? 'Στέλεχος' : 'Στρατιώτης') : null),
    true,
  ),
  ...soldierCols<EndRec>('end', s),
  ...soldierOwnCols<EndRec>('end', s),
];

/** «Λήξη». */
export const END = source<EndRec>('end', cols, items);
