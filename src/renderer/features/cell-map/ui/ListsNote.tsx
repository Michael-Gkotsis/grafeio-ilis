// Name lists and other sheets in the summary of the screen «Χάρτης…» (step 5 of the template map).
//
// Purpose: `ListsNote` = the lists of the map (on every sheet) and, for each, what happens when the people of the day
//   are more than its rows: the export says it, or new rows go into the file the app writes (`CellMap.grow`);
//   `SideSelect` = «Άλλο φύλλο του αρχείου» (the screen shows another sheet of the same file and its cells go into the
//   same map); `SideNote` = the line that says which sheet is on the screen; `OutsHint` = the Εξοδούχοι file has no
//   list of Εξοδούχοι or Παραμένοντες yet (the screen says it and does not demand it: a unit may write no stayers).
// Does NOT: hold the draft or change it: it calls the actions it gets.
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#601, #602, src/renderer/screens/cellMapLists.ts).
// Covering test: test/cell-map-lists-screen.test.ts, test/cell-map-outs.test.ts.
import { listKey } from '../../../../core/excel-in/cellMapLists';
import type { MapSlot } from '../../../../core/excel-in/cellMap';
import { listSums, sideCount } from '../../../../core/excel-in/cellMapEdit';
import { Alert, Select, type ValueEvent } from '../../../shared/ui';
import { PART_SHORT } from '../model/lists';

/** Props of `ListsNote`. */
export interface ListsNoteProps {
  slots: MapSlot[];
  /** The lists that take new rows. */
  grow: string[];
  setGrow: (state: string, on: boolean) => void;
}

/** «Λίστες ονομάτων»: one line per list of the map, with the choice «πες το μου» / «βάλε νέες γραμμές». */
export function ListsNote({ slots, grow, setGrow }: ListsNoteProps) {
  const sums = listSums(slots);
  if (!sums.length) return null;
  return (
    <div>
      <h3 className="cmap__h">Λίστες ονομάτων</h3>
      <ul className="cmap__miss">
        {sums.map((list) => (
          <li key={list.state}>
            <span>
              <b>{list.label}</b>: {list.rows === 1 ? '1 γραμμή' : list.rows + ' γραμμές'}
              <small className="muted"> {list.parts.map((part) => PART_SHORT[part]).join(', ')}</small>
            </span>
            <Select
              className="ui-input"
              aria-label={'Όταν τα άτομα της λίστας «' + list.label + '» είναι περισσότερα από τις γραμμές της'}
              value={grow.includes(list.state) ? 'grow' : 'say'}
              onChange={(e: ValueEvent) => setGrow(list.state, e.target.value === 'grow')}
            >
              <option value="say">Περισσότερα άτομα από γραμμές: πες το μου</option>
              <option value="grow">Περισσότερα άτομα από γραμμές: βάλε νέες γραμμές</option>
            </Select>
          </li>
        ))}
      </ul>
      {grow.some((id) => sums.some((list) => list.state === id)) && (
        <p className="tm__help">
          Νέες γραμμές: όταν τη μέρα του εντύπου τα άτομα είναι περισσότερα, η εφαρμογή βάζει στο αρχείο που βγάζει νέες
          γραμμές κάτω από την τελευταία γραμμή της λίστας, ίδιες με αυτήν. Το αρχείο σου δεν αλλάζει. Δες το αποτέλεσμα
          στην καρτέλα «Έλεγχος».
        </p>
      )}
    </div>
  );
}

/** Props of `SideSelect`. */
export interface SideSelectProps {
  /** Every sheet of the file. */
  sheets: string[];
  /** The sheet of the map. */
  main: string;
  /** The other sheet on the screen; empty = the sheet of the map. */
  value: string;
  /** The cells of the draft as they are saved (the cells of another sheet carry its name). */
  slots: MapSlot[];
  busy?: boolean;
  onChange: (sheet: string) => void;
}

/** «Άλλο φύλλο του αρχείου»; nothing when the file has one sheet. */
export function SideSelect({ sheets, main, value, slots, busy, onChange }: SideSelectProps) {
  const others = sheets.filter((name) => name !== main);
  if (!others.length) return null;
  const count = sideCount(slots);
  const cells = (name: string) => (count[name] ? ' · ' + (count[name] === 1 ? '1 κελί' : count[name] + ' κελιά') : '');
  return (
    <div className="field cmap__pick cmap__pick--side">
      <label className="field__label" htmlFor="cm-side">
        Άλλο φύλλο του αρχείου
      </label>
      <Select
        id="cm-side"
        className="ui-input"
        value={value}
        disabled={!!busy}
        onChange={(e: ValueEvent) => onChange(e.target.value)}
      >
        <option value="">Κανένα: δείξε το φύλλο του χάρτη</option>
        {others.map((name) => (
          <option key={name} value={name}>
            {name + cells(name)}
          </option>
        ))}
      </Select>
    </div>
  );
}

const OUTS_LISTS: [string, string][] = [
  ['out:OUT', 'εξοδούχων'],
  ['out:STAY', 'παραμενόντων'],
];
const hasList = (slots: MapSlot[], id: string) => slots.some((slot) => slot.t === 'list' && listKey(slot) === id);

/**
 * The Εξοδούχοι file: the map has no list of Εξοδούχοι or Παραμένοντες yet. A list the app proposes (yellow cells) is
 * not «missing»: the message says to accept it (P-085). `others` = the file has more sheets.
 */
export function OutsHint({ slots, props, others }: { slots: MapSlot[]; props: MapSlot[]; others: boolean }) {
  const lacks = OUTS_LISTS.filter(([id]) => !hasList(slots, id));
  const names = (list: [string, string][]) => list.map(([, name]) => name);
  const proposed = lacks.filter(([id]) => hasList(props, id));
  const miss = lacks.filter(([id]) => !hasList(props, id));
  if (!lacks.length) return null;
  return (
    <Alert tone={hasList(slots, 'out:OUT') || hasList(props, 'out:OUT') ? 'info' : 'warn'}>
      <span>
        {proposed.length > 0 &&
          'Η εφαρμογή προτείνει λίστα ' +
            names(proposed).join(' και ') +
            ' (κίτρινα κελιά): πάτα «Δέξου» αν είναι σωστή. '}
        {miss.length > 0 &&
          'Ο χάρτης δεν έχει λίστα ' +
            names(miss).join(' ούτε ') +
            '. Διάλεξε τα κελιά της στην εικόνα και πάτα «Άτομο λίστας».' +
            (others ? ' Αν είναι σε άλλο φύλλο, διάλεξέ το στο «Άλλο φύλλο του αρχείου».' : '')}
      </span>
    </Alert>
  );
}

/** The line that says the screen shows the sheet `sheet`, not the sheet of the map `main`. */
export function SideNote({ sheet, main }: { sheet: string; main: string }) {
  return (
    <Alert tone="info">
      <span>
        Βλέπεις το φύλλο <b>«{sheet}»</b> του ίδιου αρχείου. Τα κελιά που λες εδώ μπαίνουν στον ίδιο χάρτη με το φύλλο «
        {main}» και γράφονται στην ίδια εξαγωγή. Οι «Γραμμές του εντύπου» αλλάζουν μόνο στο φύλλο «{main}».
      </span>
    </Alert>
  );
}
