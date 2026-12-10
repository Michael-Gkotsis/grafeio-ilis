// The back page of the ΗΚΑΙ on the screen «Χάρτης…» (step 5c of the template map): the answer of a cell and the summary.
//
// Purpose: `BackForm` = «Πίσω σελίδα» in the panel of a cell: which section of the day's changes or which single item
//   (Λ/Υ, guards, vehicles…) the app writes there; `BackNote` = «Πίσω σελίδα» in the summary: the proposals of the app
//   (yellow cells, «Δέξου τα»), what the map has, what has no cell and «Δεν τα έχει αυτό το έντυπο».
// Does NOT: hold the draft or change it: it calls the actions it gets (model/useHkBack.ts keeps the state).
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#603, src/renderer/screens/cellMapBack.ts). A section in ONE cell takes all the lines of the
//   day; in SEVERAL cells each cell is one row of the form, so the form says both.
// Covering test: test/cell-map-back.test.ts (render and the dialog flow in jsdom).
import { useState } from 'react';
import type { MapSlot } from '../../../../core/excel-in/cellMap';
import {
  BACK_GROUPS,
  BACK_LABEL,
  BACK_SHORT,
  BACK_SKIP,
  backMissing,
  backSlots,
  backSums,
  isBackItem,
  isBackSec,
  type BackItem,
} from '../../../../core/excel-in/cellMapBack';
import { Alert, Button, Select, type ValueEvent } from '../../../shared/ui';
import type { BackNoteProps } from '../model/back';
import { cellsText } from '../model/hkView';

const ONE_CELL =
  'Ένα κελί: όλες οι μεταβολές της μέρας μπαίνουν σε αυτό, η μία κάτω από την άλλη. Αν το έντυπο έχει γραμμές για την' +
  ' ενότητα, διάλεξε μαζί τα κελιά όλων των γραμμών της (σύρε πάνω τους).';
const MANY_CELLS =
  'Κάθε κελί είναι μία γραμμή του εντύπου, από πάνω προς τα κάτω. Μεταβολή που δεν χωρά στο πλάτος του κελιού' +
  ' συνεχίζει στο επόμενο.';
const SINGLE = 'Γράφει ό,τι γράφει εκεί το έντυπο της εφαρμογής.';
const FIRST_ONLY = ' Μπαίνει μόνο στο πρώτο κελί της επιλογής.';

/** What the form tells the user about the item for a selection of `cells` cells. */
const helpOf = (item: BackItem, cells: number): string =>
  isBackSec(item) ? (cells === 1 ? ONE_CELL : MANY_CELLS) : SINGLE + (cells > 1 ? FIRST_ONLY : '');

/** Props of `BackForm`. */
export interface BackFormProps {
  /** The cells of the map as the sheet on the screen sees them (its own cells have no sheet name). */
  slots: MapSlot[];
  /** The selected cells, in order. */
  refs: string[];
  /** What the first selected cell has (or what the app proposes for it). */
  first?: MapSlot;
  apply: (add: MapSlot[]) => void;
}

/** The first choice: what the cell has, else the first item with no cell (a section when several cells are selected). */
function firstItem({ slots, refs, first }: BackFormProps): BackItem {
  if (first?.t === 'back') return first.item;
  const miss = backMissing(slots, []);
  return (refs.length > 1 ? miss.find(isBackSec) : miss[0]) || 'enroll';
}

/** «Πίσω σελίδα» in the panel of a cell. */
export function BackForm(p: BackFormProps) {
  const { slots, refs, apply } = p;
  const [item, setItem] = useState<BackItem>(() => firstItem(p));
  const one = refs.length === 1 || !isBackSec(item);
  const pick = (e: ValueEvent) => {
    if (isBackItem(e.target.value)) setItem(e.target.value);
  };
  return (
    <div className="cmap__form">
      <div className="field">
        <label className="field__label" htmlFor="cm-back">
          Τι από την πίσω σελίδα
        </label>
        <Select id="cm-back" className="ui-input" value={item} onChange={pick}>
          {BACK_GROUPS.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.items.map((key) => (
                <option key={key} value={key}>
                  {BACK_LABEL[key]}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
      </div>
      <p className="tm__help">{helpOf(item, refs.length)}</p>
      <div className="cmap__put">
        <Button onClick={() => apply(backSlots(slots, refs, item))}>
          Βάλε {one ? 'στο κελί' : 'στα ' + refs.length + ' κελιά'}
        </Button>
      </div>
    </div>
  );
}

/** What to do with items that have no cell; `others` = the file has more sheets. */
const missHelp = (others: boolean): string =>
  'Για να γράφονται, πάτα το κελί τους στην εικόνα (για ενότητα με γραμμές: σύρε πάνω σε όλα τα κελιά της) και διάλεξε' +
  ' «Πίσω σελίδα».' +
  (others ? ' Αν είναι σε άλλο φύλλο, διάλεξέ το στο «Άλλο φύλλο του αρχείου».' : '') +
  ' Όσα δεν έχουν κελί και η μέρα έχει κάτι για αυτά, η εξαγωγή τα λέει στις προειδοποιήσεις.';

/** «Πίσω σελίδα» in the summary. */
export function BackNote({
  all,
  props,
  waiting,
  skip,
  others,
  leavesOff,
  onLeavesAlways,
  onAccept,
  onSkip,
}: BackNoteProps) {
  const sums = backSums(all);
  const miss = backMissing(all, skip).filter((key) => !waiting.includes(key));
  return (
    <div>
      <h3 className="cmap__h">Πίσω σελίδα</h3>
      {props.length > 0 && (
        <Alert tone="warn">
          <span>
            Η εφαρμογή διαβάζει <b>{cellsText(props.length)}</b> της πίσω σελίδας (κίτρινα). Δες αν λένε το σωστό.
          </span>
          <Button size="sm" onClick={onAccept}>
            Δέξου {props.length === 1 ? 'το' : 'τα ' + props.length}
          </Button>
        </Alert>
      )}
      {leavesOff && (
        <Alert tone="warn">
          <span>Οι άδειες γράφονται μόνο όταν είναι ανοιχτός ο διακόπτης «Άδειες στο 3. Άδειες».</span>
          <Button size="sm" onClick={onLeavesAlways}>
            Γράφε τις πάντα
          </Button>
        </Alert>
      )}
      {sums.length > 0 && (
        <ul className="cmap__miss">
          {sums.map((sum) => (
            <li key={sum.item}>
              <span>
                <b>{sum.label}</b>: {cellsText(sum.cells)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {miss.length > 0 && (
        <>
          <p className="cmap__rowsum">
            <b>Χωρίς κελί:</b> {miss.map((key) => BACK_SHORT[key]).join(', ')}
          </p>
          <p className="tm__help">{missHelp(others)}</p>
          <Button size="sm" variant="outline" onClick={() => onSkip(miss.map((key) => BACK_SKIP + key))}>
            Δεν τα έχει αυτό το έντυπο
          </Button>
        </>
      )}
    </div>
  );
}
