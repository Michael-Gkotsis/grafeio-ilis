// The body of the ΗΚΑΙ screen «Χάρτης…»: the two tabs «what goes where» and «check with a real day».
//
// Purpose: `HkMapBody` draws the counts of the draft, the tab «1. Τι μπαίνει πού» (the picture of the sheet with blue
//   answered headings, green map cells with the number of the day, yellow proposals and red labels that want an answer,
//   and next to it the panel of the selection or the summary) and the tab «2. Έλεγχος με πραγματική μέρα» (the form
//   filled for a day, what was written, the warnings of the day, why the save is closed).
// Does NOT: hold state, talk to main or change the draft: everything comes in as props (so it renders in a test).
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#594, `HkMapBody`). One selected label opens the label panel; a count cell of the map (also
//   when it holds a text) and any other selection open the cell panel. The check tab draws the filled form with the same
//   `SheetPic` (main uses its preview widget, which a feature may not import here).
//   Step 5c: `bk` = the back page (cells, proposals, «Πίσω σελίδα» of a cell and of the summary); `side` = the screen of
//   another sheet of the file (ui/HkSideBody.tsx), shown in the place of the first tab.
// Covering test: test/cell-map-hk-screen.test.ts, test/cell-map-back.test.ts (render and the dialog flow in jsdom).
import type { CSSProperties, ReactNode } from 'react';
import type { Settings } from '../../../../core/model/settings';
import { dmy, type ISODate } from '../../../../core/lib/dates';
import type { MapHead, MapSlot } from '../../../../core/excel-in/cellMap';
import { slotAt, sortRefs } from '../../../../core/excel-in/cellMapEdit';
import { isLabel } from '../../../../core/excel-in/cellMapHk';
import type { HkDraft } from '../../../../core/excel-in/cellMapHkDraft';
import type { MapScreen, MapTried } from '../../../../shared/ipc/cellMap';
import { Alert, Badge, Button, Segmented, Tabs } from '../../../shared/ui';
import type { HkBack } from '../model/back';
import type { Mark, MapTab, Zoom } from '../model/draft';
import { hkMarks, hkView, type HkView } from '../model/hkView';
import type { GrowProps } from '../model/grow';
import type { MovedProps } from '../model/moved';
import { oldAmong, oldOn, type OldProps } from '../model/old';
import { HkCellPanel } from './HkCellPanel';
import { HkHeadPanel } from './HkHeadPanel';
import { HkSummary } from './HkSummary';
import { oldCount } from './OldBox';
import { WasPic, WasSwitch } from './MovedBox';
import { TrialDay } from './TrialDay';
import { SheetPic, TINT } from './SheetPic';

/** Props of `HkMapBody`. */
export interface HkBodyProps {
  model: MapScreen;
  /** The settings of the app (the name main uses, so the test of the screen is the same on both branches). */
  st: Settings;
  d: HkDraft;
  /** The open proposals. */
  props: MapHead[];
  tab: MapTab;
  sel: string[];
  zoom: Zoom;
  /** The day of the trial and of the numbers on the picture (ISO). */
  date: ISODate;
  /** Cell to what it shows on the picture (`hkValues`). */
  values: Record<string, string>;
  trial: MapTried | null;
  trialErr: string;
  busy: boolean;
  onTab: (tab: MapTab) => void;
  onSel: (refs: string[], add: boolean) => void;
  onZoom: (zoom: Zoom) => void;
  onDate: (date: ISODate) => void;
  setHead: (ref: string, head: MapHead | null) => void;
  setOwn: (add: MapSlot[], drop: string[]) => void;
  /** The cells follow their headings again. */
  back: (refs: string[]) => void;
  acceptAll: () => void;
  /** Rows and states that are «not on this form»; null = ask about all of them again. */
  setSkip: (keys: string[] | null) => void;
  setZero: (on: boolean) => void;
  /** «Το αρχείο άλλαξε»: what the app found on the new file; without it the file is the one of the map. */
  moved?: MovedProps;
  /** «Πρόσθεσε στο έντυπο» (step 4b): new rows and columns of the form; without it the screen does not offer them. */
  grow?: GrowProps;
  /** The back page (step 5c); without it the screen does not offer «Πίσω σελίδα». */
  bk?: HkBack;
  /** The screen of another sheet of the file (`HkSideBody`): it takes the place of the tab «1. Τι μπαίνει πού». */
  side?: ReactNode;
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
const CHECK_HELP =
  'Έτσι θα βγει το αρχείο. Τίποτα δεν έχει αποθηκευτεί ακόμα και το αρχείο σου δεν αλλάζει. Οι τύποι του εντύπου' +
  ' (σύνολα) υπολογίζονται όταν το ανοίξεις στο Excel.';

/** One colour of the legend; without `mark` the swatch is the paper. */
function Swatch({ mark, children }: { mark?: Mark; children: ReactNode }) {
  const style = mark ? ({ '--cmap-sw': TINT[mark] } as CSSProperties) : undefined;
  return (
    <>
      <span className="cmap__sw" style={style} /> {children}{' '}
    </>
  );
}

/** The panel next to the picture: one label, cells one by one, or the summary. */
function SidePanel({ p, view }: { p: HkBodyProps; view: HkView }) {
  const { model, d, props } = p;
  const one = p.sel.length === 1 ? p.sel[0] : '';
  const counts = view.slots.filter((slot) => slot.t === 'count');
  // an old text of the form (a title with a date) is answered in the panel of the cell, not as a heading
  const old = oldAmong(p.old, [one]).length > 0;
  const isHead =
    !!one && !old && (isLabel(model.texts[one]) || d.heads.some((h) => h.ref === one)) && !slotAt(counts, one);
  const onBack = () => p.onSel([], false);
  if (isHead)
    return (
      <HkHeadPanel
        key={one}
        model={model}
        settings={p.st}
        d={d}
        props={props}
        ask={view.ask.find((a) => a.ref === one)}
        refCell={one}
        date={p.date}
        setHead={p.setHead}
        setOwn={p.setOwn}
        onBack={onBack}
        grow={p.grow}
      />
    );
  if (p.sel.length)
    return (
      <HkCellPanel
        key={sortRefs(p.sel)[0]}
        model={model}
        settings={p.st}
        d={d}
        cross={view.cross}
        propCells={view.propCells}
        sel={p.sel}
        date={p.date}
        setOwn={p.setOwn}
        back={p.back}
        onBack={onBack}
        bk={p.bk}
        old={p.old}
      />
    );
  return (
    <HkSummary
      model={model}
      settings={p.st}
      d={d}
      props={props}
      view={view}
      acceptAll={p.acceptAll}
      onPick={(ref) => p.onSel([ref], false)}
      setSkip={p.setSkip}
      setZero={p.setZero}
      moved={p.moved}
      grow={p.grow}
      backNote={p.bk?.note}
      old={p.old}
    />
  );
}

/** The picture of the file as it is now with its legend; with no selection it frames the cells «Δείξε τα» asked for. */
function NowPic({ p, view }: { p: HkBodyProps; view: HkView }) {
  const sel = !p.sel.length && p.moved ? p.moved.look : p.sel;
  return (
    <>
      <SheetPic
        pv={p.model.pv}
        marks={hkMarks(
          view,
          p.d,
          p.props,
          p.bk?.props,
          oldOn(p.old, p.model.sheet).map((cell) => cell.ref),
        )}
        values={p.values}
        sel={sel}
        onSel={p.onSel}
        zoom={p.zoom}
      />
      <p className="cmap__legend">
        <Swatch mark="head">Επικεφαλίδα που απάντησες</Swatch>
        <Swatch mark="ok">Κελί του χάρτη</Swatch>
        <Swatch mark="prop">Πρόταση της εφαρμογής</Swatch>
        <Swatch mark="bad">Θέλει απάντηση</Swatch>
        <Swatch mark="old">Παλιό κείμενο του εντύπου</Swatch>
        <Swatch>Δεν αλλάζει</Swatch>
      </p>
    </>
  );
}

/** The tab «1. Τι μπαίνει πού»: the picture with the colours, and next to it the panel. */
function MapStep({ p, view }: { p: HkBodyProps; view: HkView }) {
  const mv = p.moved;
  return (
    <div className="cmap__cols">
      <div className="cmap__left">
        <div className="cmap__bar">
          <span className="tm__help">Τα πράσινα κελιά δείχνουν τους αριθμούς της {dmy(p.date)}.</span>
          <Segmented small label="Μέγεθος εικόνας" value={p.zoom} onChange={p.onZoom} items={ZOOMS} />
          <WasSwitch mv={mv} />
        </div>
        {mv?.was && mv.pvWas ? <WasPic key="was" mv={mv} zoom={p.zoom} /> : <NowPic key="now" p={p} view={view} />}
      </div>
      <SidePanel p={p} view={view} />
    </div>
  );
}

/** What the trial did, next to the filled form: cells written, cells refused, the warnings of the day, the save. */
function CheckNotes({ p, view }: { p: HkBodyProps; view: HkView }) {
  const { trial, props } = p;
  return (
    <div className="cmap__panel">
      <p className="tm__help">{CHECK_HELP}</p>
      {trial && (
        <Alert tone={trial.refused.length ? 'warn' : 'ok'}>
          <span>
            <b>{trial.written} κελιά γράφτηκαν.</b> Κανένα άλλο κελί δεν άλλαξε.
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
      {props.length + view.lines.length > 0 && (
        <Alert tone="warn">
          <span>{props.length + view.lines.length} προτάσεις δεν τις έχεις δεχτεί: τα κελιά τους δεν γράφονται.</span>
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
      {view.why ? (
        <Alert tone="warn">
          <span>Η «Αποθήκευση και χρήση» δεν ανοίγει ακόμα. {view.why}.</span>
          <Button size="sm" variant="outline" onClick={() => p.onTab('map')}>
            Πήγαινε
          </Button>
        </Alert>
      ) : (
        trial && (
          <Alert tone="ok">
            <span>Ο χάρτης είναι πλήρης. Πάτα «Αποθήκευση και χρήση».</span>
          </Alert>
        )
      )}
    </div>
  );
}

/** The tab «2. Έλεγχος με πραγματική μέρα»: the day, the form filled for it, and the notes of the trial. */
function CheckStep({ p, view }: { p: HkBodyProps; view: HkView }) {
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
      <CheckNotes p={p} view={view} />
    </div>
  );
}

/** The body: the counts of the draft, the tabs and the open tab. */
export function HkMapBody(p: HkBodyProps) {
  const { d, props, tab } = p;
  const view = hkView(p.model, p.st, d, props, p.trial?.refused, p.old?.cells.length);
  const askN = view.ask.length;
  return (
    <div className="tm cmap">
      <div className="tm__sum">
        {p.moved && <Badge tone="warn">Το αρχείο άλλαξε</Badge>}
        <Badge tone="ok">{p.bk ? p.bk.all.length : view.slots.length} κελιά στον χάρτη</Badge>
        <Badge>{d.heads.length} επικεφαλίδες</Badge>
        {props.length + view.lines.length > 0 && (
          <Badge tone="warn">{props.length + view.lines.length} προτάσεις για έλεγχο</Badge>
        )}
        {p.old && p.old.cells.length > 0 && <Badge tone="warn">{oldCount(p.old.cells.length)} χωρίς απάντηση</Badge>}
        {askN > 0 && (
          <Badge tone="bad">{askN === 1 ? '1 ετικέτα θέλει απάντηση' : askN + ' ετικέτες θέλουν απάντηση'}</Badge>
        )}
        {view.left > 0 && <Badge tone="bad">{view.left} γραμμές ή καταστάσεις χωρίς κελί</Badge>}
      </div>
      <Tabs value={tab} onChange={p.onTab} items={TABS} />
      {tab === 'map' && (p.side || <MapStep p={p} view={view} />)}
      {tab === 'check' && <CheckStep p={p} view={view} />}
    </div>
  );
}
