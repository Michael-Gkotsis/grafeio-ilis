// The ΗΚΑΙ screen «Χάρτης…» for ANOTHER sheet of the file (step 5c): the back side of the form on its own sheet.
//
// Purpose: `HkSideBody` draws the picture of the other sheet (green = map cell, yellow = proposal) and next to it the
//   panel of the selected cells («Πίσω σελίδα», «Κείμενο», «Τίποτα») or the note of the sheet with «Πίσω σελίδα» of the
//   summary. The counts of people and the headings of the table are said only on the sheet of the front page.
// Does NOT: hold the cells or change them: it calls `put` and `drop` (model/useHkBack.ts keeps the state).
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#603, `HkSideBody` and its panel in src/renderer/screens/cellMapBack.ts). `HkMapBody` shows it
//   in the place of the tab «1. Τι μπαίνει πού».
// Covering test: test/cell-map-back.test.ts (the dialog flow in jsdom).
import { useState, type CSSProperties } from 'react';
import type { ISODate } from '../../../../core/lib/dates';
import type { AppState } from '../../../../core/model/state';
import { upper } from '../../../../core/lib/text';
import { mapText, type MapSlot } from '../../../../core/excel-in/cellMap';
import { slotAt, sortRefs, textWithDay } from '../../../../core/excel-in/cellMapEdit';
import { backSlotLabel } from '../../../../core/excel-in/cellMapBack';
import type { MapScreen } from '../../../../shared/ipc/cellMap';
import { useStore } from '../../../shared/model';
import { Alert, Badge, Button, Segmented } from '../../../shared/ui';
import { backValues, type BackNoteProps } from '../model/back';
import type { Mark, Zoom } from '../model/draft';
import { BackForm, BackNote } from './BackForm';
import { oldOn, type OldProps } from '../model/old';
import { BackBtn, DayText } from './HkPicks';
import { OldBox, OldPick } from './OldBox';
import { SheetPic, TINT } from './SheetPic';

type SideKind = 'back' | 'text' | 'none';

const KINDS: { value: SideKind; label: string }[] = [
  { value: 'back', label: 'Πίσω σελίδα' },
  { value: 'text', label: 'Κείμενο' },
  { value: 'none', label: 'Τίποτα' },
];
const ZOOMS: { value: Zoom; label: string }[] = [
  { value: 'fit', label: 'Όλη η σελίδα' },
  { value: 'full', label: 'Μεγάλο' },
];
const swatch = (mark: Mark) => ({ '--cmap-sw': TINT[mark] }) as CSSProperties;

/** Props of `HkSideBody`. */
export interface HkSideProps {
  /** The other sheet as it is. */
  model: MapScreen;
  /** The sheet of the front page. */
  main: string;
  /** Every cell of the map as this sheet sees it (its own cells have no sheet name). */
  slots: MapSlot[];
  /** The proposals of this sheet, with no sheet name. */
  props: MapSlot[];
  note: BackNoteProps;
  sel: string[];
  zoom: Zoom;
  /** The day the text preview uses (ISO). */
  date: ISODate;
  onSel: (refs: string[], add: boolean) => void;
  onZoom: (zoom: Zoom) => void;
  /** Puts cells of this sheet into the map (`add` has no sheet name). */
  put: (add: MapSlot[]) => void;
  /** Takes cells of this sheet out of the map. */
  drop: (refs: string[]) => void;
  /** The old texts of the form with no answer (every sheet the user has seen). */
  old?: OldProps;
}

/** What one selected cell has now. */
function NowLine({ refId, p }: { refId: string; p: HkSideProps }) {
  const slot = slotAt(
    p.slots.filter((x) => !x.sheet),
    refId,
  );
  const prop = slotAt(p.props, refId);
  const text = p.model.texts[refId];
  return (
    <li>
      <b>{refId}</b>{' '}
      {slot ? (
        <Badge tone="ok">
          {slot.t === 'back' ? backSlotLabel(slot, p.slots) : slot.t === 'text' ? 'Κείμενο: ' + slot.text : ''}
        </Badge>
      ) : prop?.t === 'back' ? (
        <Badge tone="warn">Πρόταση: {backSlotLabel(prop, p.props)}</Badge>
      ) : text ? (
        <span className="muted">τώρα γράφει: «{text.slice(0, 40)}»</span>
      ) : (
        <span className="muted">άδειο</span>
      )}
    </li>
  );
}

/** The warnings of the selection: formulas and cells inside a merge. */
function Warnings({ refs, model }: { refs: string[]; model: MapScreen }) {
  const fx = refs.filter((ref) => model.fx.includes(ref));
  const kids = refs.filter((ref) => (model.kids || []).includes(ref));
  return (
    <>
      {fx.length > 0 && (
        <Alert tone="warn">
          <span>
            {fx.length === 1 ? 'Το κελί ' + fx[0] + ' έχει τύπο' : 'Τα κελιά ' + fx.join(', ') + ' έχουν τύπο'}: η
            εφαρμογή δεν γράφει ποτέ πάνω σε τύπο.
          </span>
        </Alert>
      )}
      {kids.length > 0 && (
        <Alert tone="warn">
          <span>
            {kids.length === 1 ? 'Το κελί ' + kids[0] + ' είναι' : 'Τα κελιά ' + kids.join(', ') + ' είναι'} μέσα σε
            ενωμένο κελί: διάλεξε το πρώτο κελί της ένωσης.
          </span>
        </Alert>
      )}
    </>
  );
}

/** The panel of the selected cells of the other sheet. The caller gives it a `key` from the first selected cell. */
function SidePanel({ p }: { p: HkSideProps }) {
  const { model, slots, props } = p;
  const refs = sortRefs(p.sel);
  const mine = slots.filter((slot) => !slot.sheet);
  const first = slotAt(mine, refs[0]) || slotAt(props, refs[0]);
  const raw = model.texts[refs[0]] || '';
  const [kind, setKind] = useState<SideKind>(first?.t === 'text' ? 'text' : 'back');
  const [text, setText] = useState(first?.t === 'text' ? first.text : textWithDay(raw) || raw);
  const inMap = refs.filter((ref) => slotAt(mine, ref));
  const putText = () => p.put(refs.map((ref): MapSlot => ({ ref, t: 'text', text: text.trim() })));
  return (
    <div className="cmap__panel">
      <BackBtn onBack={() => p.onSel([], false)} />
      <h3 className="cmap__h">
        {refs.length === 1
          ? 'Κελί ' + refs[0]
          : refs.length + ' κελιά: ' + refs.slice(0, 6).join(', ') + (refs.length > 6 ? '…' : '')}
      </h3>
      <ul className="cmap__now">
        {refs.slice(0, 8).map((ref) => (
          <NowLine key={ref} refId={ref} p={p} />
        ))}
        {refs.length > 8 ? <li className="muted">… και {refs.length - 8} ακόμα</li> : null}
      </ul>
      <Warnings refs={refs} model={model} />
      <OldPick old={p.old} refs={refs} />
      <p className="cmap__q">Τι γράφει εδώ η εφαρμογή;</p>
      <Segmented small label="Τι γράφει εδώ η εφαρμογή" value={kind} onChange={setKind} items={KINDS} />
      {kind === 'back' && <BackForm slots={slots} refs={refs} first={first} apply={p.put} />}
      {kind === 'text' && (
        <DayText
          id="hm-stxt"
          label={'Κείμενο' + (refs.length > 1 ? ' (το ίδιο σε κάθε κελί)' : '')}
          text={text}
          setText={setText}
          date={p.date}
          onPut={putText}
          onEmpty={() => p.put(refs.map((ref): MapSlot => ({ ref, t: 'text', text: '' })))}
        />
      )}
      {kind === 'none' && (
        <div className="cmap__form">
          <p className="tm__help">Η εφαρμογή δεν γράφει τίποτα σε αυτά τα κελιά: μένουν όπως είναι στο αρχείο.</p>
          <Button
            variant="outline"
            disabled={!inMap.length}
            why="Τα κελιά δεν είναι στον χάρτη"
            onClick={() => p.drop(refs)}
          >
            Βγάλε από τον χάρτη
          </Button>
        </div>
      )}
    </div>
  );
}

/** The colour of every cell: orange old texts, yellow proposals, green map cells over them. */
const marksOf = (mine: MapSlot[], props: MapSlot[], old: string[]): Record<string, Mark> =>
  Object.fromEntries([
    ...old.map((ref): [string, Mark] => [ref, 'old']),
    ...props.map((slot): [string, Mark] => [slot.ref, 'prop']),
    ...mine.map((slot): [string, Mark] => [slot.ref, 'ok']),
  ]);

/** What the cells show on the picture: the short name of a back page item, or the text of the day `date`. */
const valuesOf = (p: HkSideProps, mine: MapSlot[], state: AppState): Record<string, string> => ({
  ...backValues(p.props),
  ...backValues(p.slots),
  ...Object.fromEntries(
    mine.flatMap((slot) => (slot.t === 'text' ? [[slot.ref, upper(mapText(slot.text, p.date, state))]] : [])),
  ),
});

/** The note of the sheet and «Πίσω σελίδα» of the summary: what shows when no cell is selected. */
function SideSummary({ p }: { p: HkSideProps }) {
  return (
    <div className="cmap__panel">
      <Alert tone="info">
        <span>
          Βλέπεις το φύλλο <b>«{p.model.sheet}»</b> του ίδιου αρχείου. Τα κελιά που λες εδώ μπαίνουν στον ίδιο χάρτη με
          το φύλλο «{p.main}» και γράφονται στην ίδια εξαγωγή.
        </span>
      </Alert>
      <p className="tm__help">
        Πάτα ένα κελί στην εικόνα (ή σύρε πάνω σε πολλά, ή Ctrl+κλικ) και πες τι γράφει εκεί η εφαρμογή. Τα πλήθη ατόμων
        και οι επικεφαλίδες του πίνακα λέγονται στο φύλλο «{p.main}». Το αρχείο σου δεν αλλάζει.
      </p>
      {p.old && <OldBox old={p.old} />}
      <BackNote {...p.note} />
    </div>
  );
}

/** The screen of the other sheet. */
export function HkSideBody(p: HkSideProps) {
  const { state } = useStore();
  const mine = p.slots.filter((slot) => !slot.sheet);
  return (
    <div className="cmap__cols">
      <div className="cmap__left">
        <div className="cmap__bar">
          <span className="tm__help">Τα πράσινα κελιά δείχνουν τι γράφει εκεί η εφαρμογή.</span>
          <Segmented small label="Μέγεθος εικόνας" value={p.zoom} onChange={p.onZoom} items={ZOOMS} />
        </div>
        <SheetPic
          key={'side:' + p.model.sheet}
          pv={p.model.pv}
          marks={marksOf(
            mine,
            p.props,
            oldOn(p.old, p.model.sheet).map((cell) => cell.ref),
          )}
          values={valuesOf(p, mine, state)}
          sel={p.sel}
          onSel={p.onSel}
          zoom={p.zoom}
        />
        <p className="cmap__legend">
          <span className="cmap__sw" style={swatch('ok')} /> Κελί του χάρτη{' '}
          <span className="cmap__sw" style={swatch('prop')} /> Πρόταση της εφαρμογής{' '}
          <span className="cmap__sw" style={swatch('old')} /> Παλιό κείμενο του εντύπου <span className="cmap__sw" />{' '}
          Δεν αλλάζει
        </p>
      </div>
      {p.sel.length ? <SidePanel key={sortRefs(p.sel)[0]} p={p} /> : <SideSummary p={p} />}
    </div>
  );
}
