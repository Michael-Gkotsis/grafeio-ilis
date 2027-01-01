// The records of «Σημείωση»: one note of the page «Σημειώσεις».
//
// Purpose: `NOTE` = columns and records; the people of a note are in one text column.
// Does NOT: split a note by its people.
// Owner layer: core/tableview/things (pure).
// Why: a note written in the period, and every open note when the period holds today.
// Covering test: test/tableview-things-more.test.ts.
import { personMap } from '../../duty/indexes';
import type { Note } from '../../model/records';
import type { AppState } from '../../model/state';
import { noteHead, noteWho, type NoteKind, type NoteWho } from '../../notes/notes';
import { dateCol, numCol, setCol, source, textCol, type Words } from './make';
import type { ThingCol, ThingCtx, ThingRec } from './types';

interface NoteRec extends ThingRec {
  n: Note;
  who: NoteWho;
  today: string;
}

const w = (id: string, name: string, means: string, how: string): Words => ({
  id: 'note.' + id,
  name,
  section: 'Σημείωση',
  means,
  how,
  page: { view: 'notes', label: 'Σημειώσεις' },
});
const FROM_NOTE = 'Από τη σημείωση';
const FOR: Record<NoteKind, string> = { gen: 'Γενική', sol: 'Στρατιώτες', cad: 'Στελέχη', mix: 'Και τα δύο' };

/** Without the people of a closed side; a note about them only is left out (`openNotes` of the page). */
function openSide(n: Note, skip: readonly string[]): Note | null {
  const p = skip.includes('side:p');
  const c = skip.includes('side:c');
  if (!p && !c) return n;
  const { pid, cid, pids, cids, ...rest } = n;
  const left = {
    ...rest,
    ...(p ? {} : { pids: pids ?? (pid != null ? [pid] : []) }),
    ...(c ? {} : { cids: cids ?? (cid ? [cid] : []) }),
  };
  const had = (pids?.length || 0) + (cids?.length || 0) + (pid != null ? 1 : 0) + (cid ? 1 : 0);
  return had && !left.pids?.length && !left.cids?.length ? null : left;
}

function items({ s, when, from, to }: ThingCtx): NoteRec[] {
  const pm = personMap(s.people);
  const now = from <= when.today && when.today <= to;
  return (s.notes || []).flatMap((note): NoteRec[] => {
    if (!((note.at >= from && note.at <= to) || (now && !note.done))) return [];
    const n = openSide(note, when.skip || []);
    if (!n) return [];
    const who = noteWho(s, n, pm);
    const one = who.items.length === 1 ? who.items[0].key : '';
    return [
      {
        key: 'note:' + n.id,
        label: noteHead(n.text),
        ...(one.startsWith('p') ? { pid: Number(one.slice(1)) } : {}),
        ...(one.startsWith('c') ? { cid: one.slice(1) } : {}),
        n,
        who,
        today: when.today,
      },
    ];
  });
}

const cols = (_s: AppState): ThingCol<NoteRec>[] => [
  textCol('note', w('text', 'Σημείωση', 'Το κείμενο της σημείωσης', FROM_NOTE), (r) => r.n.text),
  dateCol('note', w('at', 'Γράφτηκε', 'Η μέρα που γράφτηκε', FROM_NOTE), (r) => r.n.at),
  textCol('note', w('who', 'Ποιους αφορά', 'Τα άτομα της σημείωσης', FROM_NOTE), (r) =>
    r.who.items.length ? r.who.label : null,
  ),
  textCol(
    'note',
    w('for', 'Για ποιους', 'Γενική, για στρατιώτες, για στελέχη ή και τα δύο', FROM_NOTE),
    (r) => FOR[r.who.kind],
    true,
  ),
  numCol('note', w('people', 'Άτομα', 'Πόσα άτομα αφορά', FROM_NOTE), (r) => r.who.items.length),
  dateCol('note', w('rem', 'Υπενθύμιση', 'Η μέρα της υπενθύμισης', FROM_NOTE), (r) => r.n.rem ?? null),
  textCol('note', w('remAt', 'Ώρα υπενθύμισης', 'Η ώρα της υπενθύμισης', FROM_NOTE), (r) => r.n.remAt || null),
  setCol(
    'note',
    w('due', 'Ήρθε η υπενθύμιση', 'Η μέρα της υπενθύμισης ήρθε και δεν έγινε', 'Όπως στη σελίδα «Σημειώσεις»'),
    (r) => !r.n.done && !!r.n.rem && r.n.rem <= r.today,
  ),
  setCol('note', w('star', 'Με αστέρι', 'Την έχεις σημαδέψει', FROM_NOTE), (r) => !!r.n.star),
  setCol('note', w('open', 'Ανοιχτή', 'Δεν έχει γίνει', FROM_NOTE), (r) => !r.n.done),
  dateCol('note', w('done', 'Έγινε στις', 'Η μέρα που έγινε', FROM_NOTE), (r) => r.n.done ?? null),
];

/** «Σημείωση». */
export const NOTE = source<NoteRec>('note', cols, items);
