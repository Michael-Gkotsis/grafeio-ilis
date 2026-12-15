// The panel of cells answered one by one on the ΗΚΑΙ screen «Χάρτης…»: a number of people, the back page, a text, or
// nothing.
//
// Purpose: `HkCellPanel` shows what every selected cell has now (in the map and from which headings, a proposal, the
//   text of the form, empty), warns about formulas and merges, lets cells follow their headings again, and asks what
//   the app writes there. It is the way for a cell outside a table («ΣΕ ΥΠΗΡΕΣΙΑ: 3»).
// Does NOT: hold the draft (the caller does) or decide the first answer (model/useHkPanel.ts).
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#594, `CellPanel`; #603 «Πίσω σελίδα»). The caller gives it a `key` from the first selected
//   cell.
// Covering test: test/cell-map-hk-screen.test.ts, test/cell-map-back.test.ts (render and the dialog flow in jsdom).
import type { ISODate } from '../../../../core/lib/dates';
import type { MapSlot } from '../../../../core/excel-in/cellMap';
import type { ColRule, RowRule } from '../../../../core/excel-in/hkRules';
import { slotAt } from '../../../../core/excel-in/cellMapEdit';
import { backSlotLabel } from '../../../../core/excel-in/cellMapBack';
import type { CrossCell } from '../../../../core/excel-in/cellMapHk';
import { colText, rowText } from '../../../../core/excel-in/cellMapHkDraft';
import { Alert, Badge, Button, Segmented } from '../../../shared/ui';
import { cellsText, quote } from '../model/hkView';
import { useCellPanel, type CellKind, type CellPanelIn, type CellPanelState } from '../model/useHkPanel';
import type { OldProps } from '../model/old';
import { BackForm } from './BackForm';
import { BackBtn, ColPickBox, DayText, WhoPick } from './HkPicks';
import { OldPick } from './OldBox';

const KINDS: { value: CellKind; label: string }[] = [
  { value: 'count', label: 'Αριθμό ατόμων' },
  { value: 'back', label: 'Πίσω σελίδα' },
  { value: 'text', label: 'Κείμενο' },
  { value: 'none', label: 'Τίποτα' },
];
const KINDS_FRONT = KINDS.filter((kind) => kind.value !== 'back');
const TABLE_HELP =
  'Για κελί έξω από πίνακα (π.χ. «ΣΕ ΥΠΗΡΕΣΙΑ: 3»). Μέσα σε πίνακα είναι πιο γρήγορο να πατήσεις τις επικεφαλίδες του.';

/** Props of `HkCellPanel`. */
export interface HkCellPanelProps extends CellPanelIn {
  /** The yellow cells. */
  propCells: CrossCell[];
  /** The day the text preview uses (ISO). */
  date: ISODate;
  setOwn: (add: MapSlot[], drop: string[]) => void;
  /** The cells follow their headings again. */
  back: (refs: string[]) => void;
  onBack: () => void;
  /** The old texts of the form with no answer: a selected old cell shows its proposal first. */
  old?: OldProps;
}

/** What one selected cell has now. */
function NowLine({ refId, p, s }: { refId: string; p: HkCellPanelProps; s: CellPanelState }) {
  const slot = slotAt(s.slots, refId);
  const head = s.byHead(refId);
  const yellow = p.propCells.find((cell) => cell.ref === refId);
  const backProp = slotAt(p.bk?.props || [], refId);
  const rule = (x: { row: RowRule; col: ColRule }) => rowText(x.row, p.settings) + ' · ' + colText(x.col, p.settings);
  const has = (x: MapSlot) =>
    x.t === 'count'
      ? rule(x)
      : x.t === 'text'
        ? 'Κείμενο: ' + x.text
        : x.t === 'back'
          ? backSlotLabel(x, p.bk?.all)
          : '';
  return (
    <li>
      <b>{refId}</b>{' '}
      {slot ? (
        <>
          <Badge tone="ok">{has(slot)}</Badge>
          {head && !slotAt(p.d.own, refId) ? (
            <small className="muted">
              {' '}
              από {quote(p.model, head.who)} και {quote(p.model, head.of)}
            </small>
          ) : null}
        </>
      ) : yellow ? (
        <>
          <Badge tone="warn">Πρόταση: {rule(yellow)}</Badge>
          {yellow.who === yellow.of && (
            <Button
              size="sm"
              onClick={() => p.setOwn([{ ref: refId, t: 'count', row: yellow.row, col: yellow.col }], [])}
            >
              Σωστό
            </Button>
          )}
        </>
      ) : backProp?.t === 'back' ? (
        <Badge tone="warn">Πρόταση: {backSlotLabel(backProp, p.bk?.props)}</Badge>
      ) : p.model.texts[refId] ? (
        <span className="muted">τώρα γράφει: «{p.model.texts[refId].slice(0, 40)}»</span>
      ) : (
        <span className="muted">άδειο</span>
      )}
    </li>
  );
}

/** The warnings of the selection: formulas, cells inside a merge, cells that do not follow their headings. */
function Warnings({ p, s }: { p: HkCellPanelProps; s: CellPanelState }) {
  const { fx, kids, off } = s;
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
      {off.length > 0 && (
        <div className="cmap__acts">
          <span className="tm__help">Οι επικεφαλίδες δίνουν άλλη απάντηση για {cellsText(off.length)}.</span>
          <Button size="sm" variant="outline" onClick={() => p.back(off)}>
            Όπως οι επικεφαλίδες
          </Button>
        </div>
      )}
    </>
  );
}

/** The answer «a number of people»: whom it counts, what it counts, and «Βάλε». */
function CountForm({ p, s }: { p: HkCellPanelProps; s: CellPanelState }) {
  const { refs, row, colPick, lg } = s;
  const col = colPick.col;
  const put = () => {
    if (row && col)
      p.setOwn(
        refs.map((ref): MapSlot => ({ ref, t: 'count', row, col })),
        [],
      );
  };
  return (
    <div className="cmap__form">
      {lg ? (
        <Alert tone="info">
          <span>
            Η εφαρμογή διάβασε την ετικέτα {quote(p.model, lg.ref)} αριστερά του κελιού. Δες αν η απάντηση από κάτω
            είναι σωστή.
          </span>
        </Alert>
      ) : (
        <p className="tm__help">{TABLE_HELP}</p>
      )}
      <b className="cmap__grp">Ποιους μετρά</b>
      <WhoPick settings={p.settings} row={row} onRow={s.setRow} />
      <ColPickBox settings={p.settings} c={colPick} />
      <div className="cmap__put">
        <Button disabled={!row || !col} why={!row ? 'Διάλεξε ποιους μετρά' : 'Διάλεξε τι μετρά'} onClick={put}>
          Βάλε {refs.length === 1 ? 'στο κελί' : 'στα ' + refs.length + ' κελιά'}
        </Button>
      </div>
    </div>
  );
}

/** The panel. */
export function HkCellPanel(p: HkCellPanelProps) {
  const s = useCellPanel(p);
  const { refs, kind } = s;
  const text = s.text.trim();
  return (
    <div className="cmap__panel">
      <BackBtn onBack={p.onBack} />
      <h3 className="cmap__h">
        {refs.length === 1
          ? 'Κελί ' + refs[0]
          : refs.length + ' κελιά: ' + refs.slice(0, 6).join(', ') + (refs.length > 6 ? '…' : '')}
      </h3>
      <ul className="cmap__now">
        {refs.slice(0, 8).map((ref) => (
          <NowLine key={ref} refId={ref} p={p} s={s} />
        ))}
        {refs.length > 8 ? <li className="muted">… και {refs.length - 8} ακόμα</li> : null}
      </ul>
      <Warnings p={p} s={s} />
      <OldPick old={p.old} refs={refs} />
      <p className="cmap__q">Τι γράφει εδώ η εφαρμογή;</p>
      <Segmented
        small
        label="Τι γράφει εδώ η εφαρμογή"
        value={kind}
        onChange={s.setKind}
        items={p.bk ? KINDS : KINDS_FRONT}
      />
      {kind === 'back' && p.bk && <BackForm slots={p.bk.all} refs={refs} first={s.first} apply={p.bk.put} />}
      {kind === 'count' && <CountForm p={p} s={s} />}
      {kind === 'text' && (
        <DayText
          id="hm-ctxt"
          label={'Κείμενο' + (refs.length > 1 ? ' (το ίδιο σε κάθε κελί)' : '')}
          text={s.text}
          setText={s.setText}
          date={p.date}
          onPut={() =>
            p.setOwn(
              refs.map((ref): MapSlot => ({ ref, t: 'text', text })),
              [],
            )
          }
          onEmpty={() =>
            p.setOwn(
              refs.map((ref): MapSlot => ({ ref, t: 'text', text: '' })),
              [],
            )
          }
        />
      )}
      {kind === 'none' && (
        <div className="cmap__form">
          <p className="tm__help">Η εφαρμογή δεν γράφει τίποτα σε αυτά τα κελιά: μένουν όπως είναι στο αρχείο.</p>
          <div className="cmap__put">
            <Button
              variant="outline"
              disabled={!s.inMap.length}
              why="Τα κελιά δεν είναι στον χάρτη"
              onClick={() => p.setOwn([], refs)}
            >
              Βγάλε από τον χάρτη
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
