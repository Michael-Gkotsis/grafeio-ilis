// The body of the screen «Χάρτης…»: the two tabs «what goes where» and «check with a real day».
//
// Purpose: `CellMapBody` draws the counts of the draft, the tab «1. Τι μπαίνει πού» (the picture of the sheet with the
//   panel next to it) and the tab «2. Έλεγχος με πραγματική μέρα» (the form filled for a day, what was written, what is
//   missing on both sides).
// Does NOT: hold state, talk to main or change the draft: everything comes in as props (so it renders in a test).
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#585, `CellMapBody`). The check tab draws the filled form with the same `SheetPic` (main uses its
//   preview widget, which a feature may not import here); the refused cells are red on it.
//   Step 5: the body draws the sheet on the screen (the sheet of the map, or another sheet of the file: `side`), with
//   the draft as that sheet sees it; the Εξοδούχοι file (`model.kind` `outs`) has lists and no seats.
// Covering test: test/cell-map-screen.test.ts, test/cell-map-lists-screen.test.ts, test/cell-map-outs.test.ts.
import type { CSSProperties, ReactNode } from 'react';
import { dmy, type ISODate } from '../../../../core/lib/dates';
import type { MapSlot } from '../../../../core/excel-in/cellMap';
import { deadSeats, mapCheck, sortRefs, type MapCheck, type SvcOpt } from '../../../../core/excel-in/cellMapEdit';
import type { MapScreen, MapTried } from '../../../../shared/ipc/cellMap';
import { Alert, Badge, Button, NextStep, Segmented, Tabs } from '../../../shared/ui';
import { marksOf, type Draft, type Mark, type MapTab, type Show, type Zoom } from '../model/draft';
import type { ListGroups } from '../model/lists';
import { SelPanel } from './SelPanel';
import { SheetPic, TINT } from './SheetPic';
import { MissList, Summary } from './Summary';
import type { MovedProps } from '../model/moved';
import { opsText, type RowsProps } from '../model/rows';
import { WasPic, WasSwitch } from './MovedBox';
import { oldCount } from './OldBox';
import { TrialDay } from './TrialDay';
import { oldOn, type OldProps } from '../model/old';

/** Props of `CellMapBody`. */
export interface BodyProps {
  /** The model of the sheet on the screen. */
  model: MapScreen;
  svcs: SvcOpt[];
  /** The draft as the sheet on the screen sees it (a cell of another sheet has `sheet`). */
  d: Draft;
  tab: MapTab;
  sel: string[];
  show: Show;
  zoom: Zoom;
  /** The day of the trial and of the names on the picture (ISO). */
  date: ISODate;
  /** Cell to what it shows on the picture (`valuesOf`). */
  values: Record<string, string>;
  trial: MapTried | null;
  trialErr: string;
  busy: boolean;
  onTab: (tab: MapTab) => void;
  onSel: (refs: string[], add: boolean) => void;
  onShow: (show: Show) => void;
  onZoom: (zoom: Zoom) => void;
  onDate: (date: ISODate) => void;
  apply: (add: MapSlot[], drop?: string[]) => void;
  accept: (refs: string[]) => void;
  reject: (refs: string[]) => void;
  acceptAll: () => void;
  setSkip: (keys: string[], on: boolean) => void;
  /** «Σωστό, δεν μπαίνουν ποτέ»: the seats stay off the form even on days with a person. */
  seeSkip?: (keys: string[]) => void;
  pickSvc: (value: string) => void;
  /** The rows of the form; without it the screen shows no row actions. */
  rows?: RowsProps;
  /** «Το αρχείο άλλαξε»: what the app found on the new file; without it the file is the one of the map. */
  moved?: MovedProps;
  /** The name lists «Άτομο λίστας» offers (with the rooms of the settings). */
  lists?: ListGroups;
  /** A list takes new rows or not; without it the summary does not show the lists. */
  setGrow?: (state: string, on: boolean) => void;
  /** The answer to the question about the ΔΝ in two lists (P-178): `true` = «Εξοδούχοι χωρίς ΔΝ». */
  setDn?: (fix: boolean) => void;
  /** The screen shows another sheet of the file. */
  side?: { sheet: string; main: string };
  /** The old texts of the form with no answer (every sheet the user has seen). */
  old?: OldProps;
}

const ZOOMS: { value: Zoom; label: string }[] = [
  { value: 'fit', label: 'Όλη η σελίδα' },
  { value: 'full', label: 'Μεγάλο' },
];
const TABS: { value: MapTab; label: string }[] = [
  { value: 'map', label: '1. Τι μπαίνει πού' },
  { value: 'check', label: '2. Έλεγχος με πραγματική μέρα' },
];

/** One colour of the legend; without `mark` the swatch is the paper. */
function Swatch({ mark, children }: { mark?: Mark; children: ReactNode }) {
  const style = mark ? ({ '--cmap-sw': TINT[mark] } as CSSProperties) : undefined;
  return (
    <>
      <span className="cmap__sw" style={style} /> {children}{' '}
    </>
  );
}

/** The picture of the file as it is now with its legend; with no selection it frames the cells «Δείξε τα» asked for. */
function NowPic({ p }: { p: BodyProps }) {
  const sel = !p.sel.length && p.moved ? p.moved.look : p.sel;
  return (
    <>
      <SheetPic
        pv={p.model.pv}
        marks={marksOf(
          p.svcs,
          p.d,
          oldOn(p.old, p.model.sheet).map((cell) => cell.ref),
        )}
        values={p.values}
        sel={sel}
        onSel={p.onSel}
        zoom={p.zoom}
      />
      <p className="cmap__legend">
        <Swatch mark="ok">Στον χάρτη</Swatch>
        <Swatch mark="prop">Πρόταση της εφαρμογής</Swatch>
        <Swatch mark="bad">Θέλει απάντηση</Swatch>
        <Swatch mark="old">Παλιό κείμενο του εντύπου</Swatch>
        <Swatch>Δεν αλλάζει</Swatch>
      </p>
    </>
  );
}

/** The tab «1. Τι μπαίνει πού»: the picture, and next to it the panel of the selection or the summary. */
function MapStep({ p, check }: { p: BodyProps; check: MapCheck }) {
  const { model, svcs, d, moved: mv } = p;
  const outs = model.kind === 'outs';
  const shows: { value: Show; label: string }[] = [
    { value: 'seats', label: outs ? 'Λίστες' : 'Θέσεις' },
    { value: 'day', label: 'Ονόματα της ' + dmy(p.date) },
  ];
  return (
    <div className="cmap__cols">
      <div className="cmap__left">
        <div className="cmap__bar">
          <Segmented small label="Τι δείχνουν τα κελιά του χάρτη" value={p.show} onChange={p.onShow} items={shows} />
          <Segmented small label="Μέγεθος εικόνας" value={p.zoom} onChange={p.onZoom} items={ZOOMS} />
          <WasSwitch mv={mv} />
        </div>
        {mv?.was && mv.pvWas ? <WasPic key="was" mv={mv} zoom={p.zoom} /> : <NowPic key="now" p={p} />}
      </div>
      {p.sel.length ? (
        <SelPanel
          key={sortRefs(p.sel)[0]}
          model={model}
          svcs={svcs}
          d={d}
          sel={p.sel}
          date={p.date}
          apply={p.apply}
          accept={p.accept}
          reject={p.reject}
          rows={p.rows}
          lists={p.lists}
          old={p.old}
        />
      ) : (
        <Summary
          svcs={svcs}
          d={d}
          check={check}
          acceptAll={p.acceptAll}
          setSkip={p.setSkip}
          seeSkip={p.seeSkip}
          pickSvc={p.pickSvc}
          rows={p.rows}
          moved={mv}
          side={p.side}
          setGrow={p.setGrow}
          setDn={p.setDn}
          outs={outs}
          others={model.sheets.length > 1}
          old={p.old}
        />
      )}
    </div>
  );
}

/** What the trial did, next to the filled form: cells written, cells refused, what is missing, the warnings of the day. */
function CheckNotes({ p, check, dead }: { p: BodyProps; check: MapCheck; dead: number }) {
  const { d, trial } = p;
  return (
    <div className="cmap__panel">
      <p className="tm__help">
        Έτσι θα βγει το αρχείο. Τίποτα δεν έχει αποθηκευτεί ακόμα και το αρχείο σου δεν αλλάζει.
      </p>
      {trial && (
        <Alert tone={trial.refused.length ? 'warn' : 'ok'}>
          <span>
            <b>{trial.written} κελιά γράφτηκαν.</b>{' '}
            {d.ops?.length ? 'Γραμμές του εντύπου: ' + opsText(d.ops) + ', όπως ζήτησες. ' : ''}Κανένα άλλο κελί δεν
            άλλαξε.
          </span>
        </Alert>
      )}
      {trial && trial.refused.length > 0 && (
        <Alert tone="bad">
          <div>
            <b>Κελιά που δεν γράφονται</b>
            <ul className="tm__issues">
              {trial.refused.map((x) => (
                <li key={x.ref}>
                  {x.ref}: {x.why}
                </li>
              ))}
            </ul>
            <small>Βγάλ' τα από τον χάρτη ή διάλεξε άλλο κελί.</small>
          </div>
        </Alert>
      )}
      <MissList noCell={check.noCell} pickSvc={p.pickSvc} setSkip={p.setSkip} />
      {d.props.length > 0 && (
        <Alert tone="warn">
          <span>
            {d.props.length === 1
              ? '1 πρόταση δεν την έχεις δεχτεί: δεν γράφεται.'
              : d.props.length + ' προτάσεις δεν τις έχεις δεχτεί: δεν γράφονται.'}
          </span>
          <Button size="sm" variant="outline" onClick={() => p.onTab('map')}>
            Δες τες
          </Button>
        </Alert>
      )}
      {trial && trial.warnings.length > 0 && (
        <Alert tone="warn">
          <div>
            <b>Για τις {dmy(p.date)}</b>
            <ul className="tm__issues">
              {trial.warnings.slice(0, 12).map((w) => (
                <li key={w}>{w}</li>
              ))}
              {trial.warnings.length > 12 ? <li>… και {trial.warnings.length - 12} ακόμα</li> : null}
            </ul>
          </div>
        </Alert>
      )}
      {trial &&
        !trial.refused.length &&
        !check.noCell.length &&
        !dead &&
        !p.old?.cells.length &&
        d.slots.length > 0 && (
          <NextStep tone="ok" title="Ο χάρτης είναι πλήρης">
            Πάτα «Αποθήκευση και χρήση».
          </NextStep>
        )}
    </div>
  );
}

/** The tab «2. Έλεγχος με πραγματική μέρα»: the day, the form filled for it, and the notes of the trial. */
function CheckStep({ p, check, dead }: { p: BodyProps; check: MapCheck; dead: number }) {
  const refused = Object.fromEntries((p.trial?.refused || []).map((x): [string, Mark] => [x.ref, 'bad']));
  return (
    <div className="cmap__cols">
      <div className="cmap__left">
        <TrialDay date={p.date} onDate={p.onDate} busy={p.busy}>
          <Segmented small label="Μέγεθος εικόνας" value={p.zoom} onChange={p.onZoom} items={ZOOMS} />
        </TrialDay>
        {p.trialErr ? (
          <Alert tone="bad">
            <span>{p.trialErr}</span>
          </Alert>
        ) : p.trial ? (
          <SheetPic pv={p.trial.pv} marks={refused} values={{}} sel={[]} zoom={p.zoom} />
        ) : (
          <p className="note">Γεμίζει το έντυπο για τις {dmy(p.date)}…</p>
        )}
      </div>
      <CheckNotes p={p} check={check} dead={dead} />
    </div>
  );
}

/** The body: the counts of the draft, the tabs and the open tab. */
export function CellMapBody(p: BodyProps) {
  const { svcs, d, tab } = p;
  const check = mapCheck(svcs, d.slots, d.skip);
  const dead = deadSeats(svcs, d.slots).length;
  const noCell = check.noCell.reduce((sum, svc) => sum + svc.seats.length, 0);
  // the proposals of the sheet on the screen
  const props = d.props.filter((slot) => !slot.sheet).length;
  return (
    <div className="tm cmap">
      <div className="tm__sum">
        {p.moved && <Badge tone="warn">Το αρχείο άλλαξε</Badge>}
        <Badge tone="ok">{d.slots.length} κελιά στον χάρτη</Badge>
        {props > 0 && <Badge tone="warn">{props === 1 ? '1 πρόταση' : props + ' προτάσεις'} για έλεγχο</Badge>}
        {p.old && p.old.cells.length > 0 && <Badge tone="warn">{oldCount(p.old.cells.length)} χωρίς απάντηση</Badge>}
        {noCell > 0 && <Badge tone="bad">{noCell} θέσεις χωρίς κελί</Badge>}
        {dead > 0 && <Badge tone="bad">{dead} κελιά με θέση που δεν υπάρχει πια</Badge>}
      </div>
      <Tabs value={tab} onChange={p.onTab} items={TABS} />
      {tab === 'map' && <MapStep p={p} check={check} />}
      {tab === 'check' && <CheckStep p={p} check={check} dead={dead} />}
    </div>
  );
}
