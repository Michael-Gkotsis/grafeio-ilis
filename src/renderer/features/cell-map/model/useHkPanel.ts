// The state of the two answer panels of the screen «Χάρτης…» of an ΗΚΑΙ form: a label, and cells one by one.
//
// Purpose: `useHeadPanel` keeps the answer for one label (heading «who», heading «what», not counted, text with the day,
//   nothing) and proposes the first answer; `useCellPanel` does the same for selected cells (count, back page, text,
//   nothing);
//   `useColPick` is the choice «what it counts» both share.
// Does NOT: change the draft (the caller applies the answer) or draw anything.
// Owner layer: renderer/features/cell-map. Imports core only.
// Why: ported from main (#594, `HeadPanel`, `CellPanel`). A panel is made again for another first cell (`key`), so the
//   first answer follows the selection. The first answer of a label, in order: what it has, the proposal, what the red
//   mark asks, what the app reads in its words, a text when it holds a date, else the side of the table that would give
//   cells with the headings answered so far.
// Covering test: test/cell-map-hk-screen.test.ts (render and the dialog flow in jsdom).
import { useMemo, useState } from 'react';
import type { Settings } from '../../../../core/model/settings';
import type { ColRule, RowRule } from '../../../../core/excel-in/hkRules';
import { hkRowList } from '../../../../core/people/hkRows';
import { svcColumns } from '../../../../core/excel-in/cellMapHkSvc';
import type { MapHead, MapSlot } from '../../../../core/excel-in/cellMap';
import { slotAt, sortRefs, textWithDay, type MapModel } from '../../../../core/excel-in/cellMapEdit';
import { crossCells, headGuesser, type CrossCell, type HeadAsk } from '../../../../core/excel-in/cellMapHk';
import {
  colOfPick,
  hkSlots,
  leftGuess,
  pickOfCol,
  type ColPick,
  type HkDraft,
} from '../../../../core/excel-in/cellMapHkDraft';
import type { HkBack } from './back';
import { sheetOf } from './hkView';

type Model = Pick<MapModel, 'texts' | 'fx' | 'kids'>;

/** What a label is: a heading «who», a heading «what», a heading that is not counted, a text with the day, or nothing. */
export type HeadKind = 'who' | 'col' | 'skip' | 'text' | 'none';
/** What a cell gets: a number of people, something of the back page (step 5c), a text, or nothing. */
export type CellKind = 'count' | 'back' | 'text' | 'none';

const stateKeys = (col: ColRule | null): string[] => (col && col.t === 'state' ? col.keys : []);

/**
 * The choice «what it counts», starting from the rule `col0` (null = states, none ticked). `svcId` = the service picked
 * for «Οι άνδρες της υπηρεσίας …»: its own column is the state.
 */
export function useColPick(col0: ColRule | null, settings: Settings) {
  const first: ColPick = col0 ? pickOfCol(col0, settings) : 'states';
  const [pick, setPick] = useState<ColPick>(first);
  const [keys, setKeys] = useState<string[]>(first === 'states' ? stateKeys(col0) : []);
  const [svcId, setSvcId] = useState('');
  const svcKey = svcColumns(settings).find((x) => x.id === svcId)?.key;
  const col = pick === 'svc' ? colOfPick(pick, svcKey ? [svcKey] : [], settings) : colOfPick(pick, keys, settings);
  return { pick, setPick, keys, setKeys, svcId, setSvcId, col };
}

/** What `ColPickBox` needs. */
export type ColPickState = ReturnType<typeof useColPick>;

/** What `useHeadPanel` reads. */
export interface HeadPanelIn {
  model: Model;
  settings: Settings;
  d: HkDraft;
  /** The open proposals. */
  props: MapHead[];
  /** The red mark of this label, when it has one. */
  ask?: HeadAsk;
  /** The label. */
  refCell: string;
}

/** How many cells the heading `head` would give at its own place with the other answered headings. */
const givesAt = (d: HkDraft, model: Model, head: MapHead): number =>
  crossCells([...d.heads.filter((h) => h.ref !== head.ref), head], sheetOf(model)).filter(
    (cell) => cell.who === head.ref || cell.of === head.ref,
  ).length;

/** The side of the table a label with no other sign is on: above rank rows it is a «what», else a «who». */
function sideOf({ model, settings, d, refCell }: HeadPanelIn): HeadKind {
  const asCol = givesAt(d, model, { ref: refCell, t: 'col', col: { t: 'force' } });
  const asWho = givesAt(d, model, { ref: refCell, t: 'who', row: { keys: hkRowList(settings.lists) } });
  return asCol > asWho ? 'col' : 'who';
}

/** The state of the panel of one label. */
export function useHeadPanel(p: HeadPanelIn) {
  const { model, settings, d, props, ask, refCell } = p;
  const cur = d.heads.find((h) => h.ref === refCell);
  const prop = props.find((h) => h.ref === refCell);
  const own = slotAt(d.own, refCell);
  const raw = model.texts[refCell] || '';
  const guess = useMemo(() => cur || prop || headGuesser(settings)(raw), [refCell]);
  const [kind, setKind] = useState<HeadKind>(() => {
    if (own?.t === 'text') return 'text';
    const known = cur?.t || prop?.t || ask?.t || (guess && guess.t !== 'skip' ? guess.t : undefined);
    return known || (textWithDay(raw) ? 'text' : sideOf(p));
  });
  const [row, setRow] = useState<RowRule | null>(guess && guess.t === 'who' ? guess.row : null);
  const colPick = useColPick(guess && guess.t === 'col' ? guess.col : null, settings);
  const [text, setText] = useState(own?.t === 'text' ? own.text : textWithDay(raw) || raw);
  const next: MapHead | null =
    kind === 'who'
      ? row && { ref: refCell, t: 'who', row }
      : kind === 'col'
        ? colPick.col && { ref: refCell, t: 'col', col: colPick.col }
        : kind === 'skip'
          ? { ref: refCell, t: 'skip' }
          : null;
  return {
    cur,
    prop,
    own,
    kind,
    setKind,
    row,
    setRow,
    colPick,
    text,
    setText,
    /** The heading the answer makes; null = not complete, or not a heading. */
    next,
    /** How many cells the answer fills. */
    gives: next && next.t !== 'skip' ? givesAt(d, model, next) : 0,
  };
}

/** What `HeadPanel` draws from. */
export type HeadPanelState = ReturnType<typeof useHeadPanel>;

/** What `useCellPanel` reads. */
export interface CellPanelIn {
  model: Model;
  settings: Settings;
  d: HkDraft;
  /** The cross cells of the answered headings. */
  cross: CrossCell[];
  /** The selected cells (at least one). */
  sel: string[];
  /** The back page (step 5c); without it the panel does not offer «Πίσω σελίδα». */
  bk?: HkBack;
}

/** The state of the panel of cells answered one by one. */
export function useCellPanel({ model, settings, d, cross, sel, bk }: CellPanelIn) {
  const refs = sortRefs(sel);
  const slots: MapSlot[] = hkSlots(d, sheetOf(model));
  const first = slotAt(slots, refs[0]);
  // a cell with no answer that the app reads as a place of the back page opens on «Πίσω σελίδα»
  const backProp = first ? undefined : slotAt(bk?.props || [], refs[0]);
  const kind0: CellKind = first?.t === 'text' ? 'text' : first?.t === 'back' || backProp ? 'back' : 'count';
  // an empty cell next to a label the app reads («ΣΕ ΥΠΗΡΕΣΙΑ: 3»): a ready answer the user sees before «Βάλε»
  const lg = useMemo(
    () => (first || refs.length !== 1 ? null : leftGuess(refs[0], sheetOf(model), settings)),
    [refs[0]],
  );
  const [kind, setKind] = useState<CellKind>(kind0);
  const [row, setRow] = useState<RowRule | null>(first?.t === 'count' ? first.row : lg ? lg.row : null);
  const colPick = useColPick(first?.t === 'count' ? first.col : lg ? lg.col : null, settings);
  const [text, setText] = useState(first?.t === 'text' ? first.text : textWithDay(model.texts[refs[0]] || '') || '');
  const byHead = (ref: string) => cross.find((cell) => cell.ref === ref);
  return {
    refs,
    slots,
    /** What the first selected cell has, or the back page proposal for it. */
    first: first || backProp,
    lg,
    kind,
    setKind,
    row,
    setRow,
    colPick,
    text,
    setText,
    byHead,
    /** Selected cells that hold a formula. */
    fx: refs.filter((ref) => model.fx.includes(ref)),
    /** Selected cells inside a merge (not its first cell). */
    kids: refs.filter((ref) => (model.kids || []).includes(ref)),
    /** Selected cross cells that do not follow their headings now (taken out, or said one by one). */
    off: refs.filter((ref) => byHead(ref) && (d.off.includes(ref) || slotAt(d.own, ref))),
    /** Selected cells that are in the map. */
    inMap: refs.filter((ref) => slotAt(slots, ref)),
  };
}

/** What `CellPanel` draws from. */
export type CellPanelState = ReturnType<typeof useCellPanel>;
