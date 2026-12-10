// The panel of the ΗΚΑΙ screen «Χάρτης…» when no cell is selected: what the map has so far and what it lacks.
//
// Purpose: `HkSummary` shows the proposals to check («Δέξου»), the start hint when the app read no heading, the labels
//   that want an answer, the ΗΚΑΙ rows and states with no cell («Δεν μπαίνουν σε αυτό το έντυπο»), what the user said is
//   not on this form («Ρώτα με ξανά»), the choice «writes 0» and «Πίσω σελίδα» (step 5c, ui/BackForm.tsx).
// Does NOT: hold the draft or change it: it calls the actions it gets.
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#594, `Summary`). Before the first cell everything is missing, so the list «missing» is hidden
//   and the start hint shows.
// Covering test: test/cell-map-hk-screen.test.ts (render and the dialog flow in jsdom).
import { HK } from '../../../../core/model/unit';
import type { Settings } from '../../../../core/model/settings';
import type { MapHead } from '../../../../core/excel-in/cellMap';
import type { MapModel } from '../../../../core/excel-in/cellMapEdit';
import { coverKeys, skipLabels, type HkDraft } from '../../../../core/excel-in/cellMapHkDraft';
import { Alert, Badge, Button } from '../../../shared/ui';
import type { BackNoteProps } from '../model/back';
import type { GrowProps } from '../model/grow';
import { cellsText, quote, type HkView } from '../model/hkView';
import type { MovedProps } from '../model/moved';
import type { OldProps } from '../model/old';
import { BackNote } from './BackForm';
import { GrowNote } from './GrowBox';
import { MovedBox } from './MovedBox';
import { OldBox } from './OldBox';

const HELP =
  'Πάτα μια επικεφαλίδα του πίνακα (π.χ. «Λοχίες» ή «ΚΑΝΟΝΙΚΕΣ») και πες τι σημαίνει. Τα κελιά όπου οι βαθμοί' +
  ' συναντούν τις καταστάσεις γεμίζουν μόνα τους. Το αρχείο σου δεν αλλάζει.';
const START =
  'Η εφαρμογή δεν διάβασε καμία επικεφαλίδα με βεβαιότητα. Ξεκίνα από μια γραμμή βαθμού και μια στήλη κατάστασης:' +
  ' μετά η εφαρμογή σου δείχνει με κόκκινο τις υπόλοιπες. Αν το έντυπο δεν έχει πίνακα (π.χ. «ΣΕ ΥΠΗΡΕΣΙΑ: 3»),' +
  ' πάτα το κελί του αριθμού και πες τι μετρά.';
const MISS_GROW =
  ', ή πρόσθεσέ τες: πάτα την ετικέτα δίπλα στην οποία θα μπει η νέα γραμμή ή στήλη και δες «Πρόσθεσε στο έντυπο»';
/** What to do with rows and states that have no cell; `grow` = the screen can add a row or a column. */
const missHelp = (grow: boolean): string =>
  'Αν το έντυπο τις έχει, πάτα την επικεφαλίδα τους. Αν όχι, πες ότι δεν μπαίνουν' +
  (grow ? MISS_GROW : '') +
  '. Όταν κάποιος είναι εκεί μια μέρα, η εξαγωγή θα το γράψει στις προειδοποιήσεις.';

/** Props of `HkSummary`. */
export interface HkSummaryProps {
  model: Pick<MapModel, 'texts'>;
  settings: Settings;
  d: HkDraft;
  /** The open proposals. */
  props: MapHead[];
  view: HkView;
  acceptAll: () => void;
  /** Selects one label on the picture. */
  onPick: (ref: string) => void;
  /** Rows and states that are «not on this form»; null = ask about all of them again. */
  setSkip: (keys: string[] | null) => void;
  setZero: (on: boolean) => void;
  /** «Το αρχείο άλλαξε»; without it the panel has no such box. */
  moved?: MovedProps;
  /** «Πρόσθεσε στο έντυπο»: the changes so far; without it the panel does not speak about new rows and columns. */
  grow?: GrowProps;
  /** «Πίσω σελίδα» (step 5c); without it the panel does not speak about the back page. */
  backNote?: BackNoteProps;
  /** The old texts of the form with no answer; without it the panel has no such box. */
  old?: OldProps;
}

/** The proposals of the app, with «Δέξου»: headings and single lines. Nothing when there is none. */
function PropsNote({ p }: { p: HkSummaryProps }) {
  const heads = p.props.length;
  const lines = p.view.lines.length;
  const n = heads + lines;
  const cells = p.view.propCells.length - lines;
  if (!n) return null;
  return (
    <Alert tone="warn">
      <span>
        Η εφαρμογή διαβάζει{' '}
        {heads > 0 && (
          <>
            <b>{heads === 1 ? '1 επικεφαλίδα' : heads + ' επικεφαλίδες'}</b> (κίτρινες)
            {cells ? ' που δίνουν ' + cellsText(cells) : ''}
          </>
        )}
        {heads > 0 && lines > 0 && ' και '}
        {lines > 0 && (
          <>
            <b>{lines === 1 ? '1 γραμμή' : lines + ' γραμμές'}</b> με αριθμό δίπλα στην ετικέτα (κίτρινα κελιά)
          </>
        )}
        . Δες αν λένε το σωστό.
      </span>
      <Button size="sm" onClick={p.acceptAll}>
        Δέξου {n === 1 ? 'την' : 'τις ' + n}
      </Button>
    </Alert>
  );
}

/** The labels that want an answer (the first 12). Nothing when there is none. */
function AskList({ p }: { p: HkSummaryProps }) {
  const { ask } = p.view;
  if (!ask.length) return null;
  return (
    <div>
      <h3 className="cmap__h">Ετικέτες που θέλουν απάντηση</h3>
      <ul className="cmap__miss">
        {ask.slice(0, 12).map((a) => (
          <li key={a.ref}>
            <span>
              <b>{quote(p.model, a.ref)}</b>{' '}
              <small className="muted">
                {a.ref} · {cellsText(a.cells.length)}
              </small>{' '}
              <Badge tone="warn">Θέλει απάντηση</Badge>
            </span>
            <Button size="sm" variant="outline" onClick={() => p.onPick(a.ref)}>
              Απάντησε
            </Button>
          </li>
        ))}
        {ask.length > 12 ? <li className="muted">… και {ask.length - 12} ακόμα</li> : null}
      </ul>
    </div>
  );
}

/** «Η ΗΚΑΙ έχει, το έντυπο όχι»: rows and states with no cell. Nothing before the first cell or when none is missing. */
function CoverBox({ p }: { p: HkSummaryProps }) {
  const { cover, left } = p.view;
  if (!left) return null;
  return (
    <div>
      <h3 className="cmap__h">Η {HK()} έχει, το έντυπο όχι</h3>
      {cover.rows.length > 0 && (
        <p className="cmap__rowsum">
          <b>Γραμμές χωρίς κελί:</b> {cover.rows.map((x) => x.label).join(', ')}
        </p>
      )}
      {cover.cols.length > 0 && (
        <p className="cmap__rowsum">
          <b>Καταστάσεις χωρίς κελί:</b> {cover.cols.map((x) => x.label).join(', ')}
        </p>
      )}
      <p className="tm__help">{missHelp(!!p.grow)}</p>
      <Button size="sm" variant="outline" onClick={() => p.setSkip(coverKeys(cover))}>
        Δεν μπαίνουν σε αυτό το έντυπο
      </Button>
    </div>
  );
}

/** What the user said is not on this form, with «Ρώτα με ξανά». Nothing when there is none. */
function SkipNote({ p }: { p: HkSummaryProps }) {
  const n = p.d.skip.length;
  if (!n) return null;
  const names = skipLabels(p.d.skip, p.settings);
  return (
    <div className="cmap__acts">
      <span className="tm__help">
        {n === 1 ? 'Δεν μπαίνει' : 'Δεν μπαίνουν'} σε αυτό το έντυπο: {names.slice(0, 10).join(', ')}
        {n > 10 ? ' και ' + (n - 10) + ' ακόμα' : ''}.
      </span>
      <Button size="sm" variant="ghost" onClick={() => p.setSkip(null)}>
        Ρώτα με ξανά
      </Button>
    </div>
  );
}

/** The panel. */
export function HkSummary(p: HkSummaryProps) {
  return (
    <div className="cmap__panel">
      {p.moved && <MovedBox mv={p.moved} />}
      <p className="tm__help">{HELP}</p>
      <PropsNote p={p} />
      {!p.view.started && (
        <Alert tone="info">
          <span>{START}</span>
        </Alert>
      )}
      <AskList p={p} />
      <CoverBox p={p} />
      <SkipNote p={p} />
      <label className="cmap__tick">
        <input type="checkbox" className="ui-check" checked={p.d.zero} onChange={(e) => p.setZero(e.target.checked)} />
        <span>Όταν δεν υπάρχει κανείς, γράφει 0 (αλλιώς το κελί μένει άδειο)</span>
      </label>
      {p.old && <OldBox old={p.old} />}
      {p.backNote && <BackNote {...p.backNote} />}
      {p.grow && <GrowNote grow={p.grow} />}
      {!p.view.why && (
        <Alert tone="ok">
          <span>Κάθε γραμμή και κατάσταση έχει κελί ή απάντηση. Δες την καρτέλα «Έλεγχος».</span>
        </Alert>
      )}
    </div>
  );
}
