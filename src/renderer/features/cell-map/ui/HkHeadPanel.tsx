// The panel of one label on the ΗΚΑΙ screen «Χάρτης…»: what the label is.
//
// Purpose: `HkHeadPanel` shows what the label has now (an answer, a proposal, a red mark) and asks what it is: a heading
//   «who», a heading «what», a heading that is not counted, a text with the day, or nothing. For a heading it says how
//   many cells the answer fills.
// Does NOT: hold the draft (the caller does) or decide the first answer (model/useHkPanel.ts).
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#594, `HeadPanel`). The caller gives it a `key` from the label, so the first answer follows
//   the selection.
// Covering test: test/cell-map-hk-screen.test.ts (render and the dialog flow in jsdom).
import type { ISODate } from '../../../../core/lib/dates';
import type { MapHead, MapSlot } from '../../../../core/excel-in/cellMap';
import type { MapModel } from '../../../../core/excel-in/cellMapEdit';
import { colText, rowText } from '../../../../core/excel-in/cellMapHkDraft';
import { Alert, Badge, Button, Select, type ValueEvent } from '../../../shared/ui';
import type { GrowProps } from '../model/grow';
import { cellsText, quote } from '../model/hkView';
import { useHeadPanel, type HeadKind, type HeadPanelIn, type HeadPanelState } from '../model/useHkPanel';
import { GrowBox } from './GrowBox';
import { BackBtn, ColPickBox, DayText, WhoPick } from './HkPicks';

const KINDS: { value: HeadKind; label: string }[] = [
  { value: 'who', label: 'Επικεφαλίδα: ποιους μετρά (βαθμοί)' },
  { value: 'col', label: 'Επικεφαλίδα: τι μετρά (κατάσταση, δύναμη)' },
  { value: 'skip', label: 'Επικεφαλίδα που δεν μετριέται' },
  { value: 'text', label: 'Κείμενο με τη μέρα (τίτλος, ημερομηνία)' },
  { value: 'none', label: 'Τίποτα: μένει όπως είναι' },
];
const SKIP_HELP =
  'Η εφαρμογή δεν γράφει τίποτα κάτω ή δίπλα από αυτή την επικεφαλίδα: τα κελιά της μένουν όπως είναι στο αρχείο' +
  ' (π.χ. σύνολο με τύπο, ή στήλη που συμπληρώνεις με το χέρι).';

/** Props of `HkHeadPanel`. */
export interface HkHeadPanelProps extends HeadPanelIn {
  model: HeadPanelIn['model'] & Pick<MapModel, 'spans'>;
  /** The day the text preview uses (ISO). */
  date: ISODate;
  setHead: (ref: string, head: MapHead | null) => void;
  setOwn: (add: MapSlot[], drop: string[]) => void;
  onBack: () => void;
  /** «Πρόσθεσε στο έντυπο»; without it the panel has no such box. */
  grow?: GrowProps;
}

const headText = (head: MapHead, p: HkHeadPanelProps): string =>
  head.t === 'who' ? rowText(head.row, p.settings) : head.t === 'col' ? colText(head.col, p.settings) : '';

/** What the label has now: its answer, else the proposal with «Σωστό» / «Όχι», else why it is red. */
function NowLine({ p, s }: { p: HkHeadPanelProps; s: HeadPanelState }) {
  const { cur, prop } = s;
  if (cur)
    return (
      <p className="cmap__rowsum">
        <Badge tone="ok">{cur.t === 'skip' ? 'Δεν μετριέται' : 'Μετρά: ' + headText(cur, p)}</Badge>
      </p>
    );
  if (prop)
    return (
      <div className="cmap__acts">
        <Badge tone="warn">Πρόταση: {headText(prop, p)}</Badge>
        <Button size="sm" onClick={() => p.setHead(p.refCell, prop)}>
          Σωστό
        </Button>
        <Button size="sm" variant="ghost" onClick={() => p.setHead(p.refCell, null)}>
          Όχι
        </Button>
      </div>
    );
  if (!p.ask) return null;
  return (
    <Alert tone="warn">
      <span>
        Είναι δίπλα σε επικεφαλίδες που απάντησες και έχει {cellsText(p.ask.cells.length)} από κάτω ή δίπλα της. Πες τι
        μετρά, ή ότι δεν μετριέται.
      </span>
    </Alert>
  );
}

/** For a heading «who» or «what»: what is still to pick, or how many cells the answer fills. */
function GivesHelp({ s }: { s: HeadPanelState }) {
  const who = s.kind === 'who';
  const text = !s.next
    ? who
      ? 'Διάλεξε τουλάχιστον μία γραμμή.'
      : 'Διάλεξε τουλάχιστον μία κατάσταση.'
    : s.gives
      ? 'Με αυτή την απάντηση γεμίζουν ' + cellsText(s.gives) + '.'
      : 'Δεν πιάνει κελί ακόμα: πες και τις επικεφαλίδες της άλλης πλευράς του πίνακα (' +
        (who ? 'τις καταστάσεις' : 'τους βαθμούς') +
        '). Αν ο αριθμός είναι σε ένα κελί δίπλα στην ετικέτα (π.χ. «ΤΙΜΩΡΗΜΕΝΟΙ: 3»), πάτα εκείνο το κελί.';
  return <p className="tm__help">{text}</p>;
}

/** The last button of the panel: «Βάλε» for a heading, «Δεν μετριέται», or «Βγάλε από τον χάρτη». */
function PutButton({ p, s }: { p: HkHeadPanelProps; s: HeadPanelState }) {
  if (s.kind === 'none')
    return (
      <div className="cmap__put">
        <Button
          variant="outline"
          disabled={!s.cur && !s.prop && !s.own}
          why="Η ετικέτα δεν είναι στον χάρτη"
          onClick={() => p.setOwn([], [p.refCell])}
        >
          Βγάλε από τον χάρτη
        </Button>
      </div>
    );
  return (
    <div className="cmap__put">
      <Button
        disabled={!s.next}
        why={s.kind === 'who' ? 'Διάλεξε γραμμές' : 'Διάλεξε κατάσταση'}
        onClick={() => p.setHead(p.refCell, s.next)}
      >
        {s.kind === 'skip' ? 'Δεν μετριέται' : 'Βάλε'}
      </Button>
    </div>
  );
}

/** The panel. */
export function HkHeadPanel(p: HkHeadPanelProps) {
  const s = useHeadPanel(p);
  const { kind } = s;
  return (
    <div className="cmap__panel">
      <BackBtn onBack={p.onBack} />
      <h3 className="cmap__h">
        Ετικέτα {p.refCell}: {quote(p.model, p.refCell)}
      </h3>
      <NowLine p={p} s={s} />
      {kind !== 'skip' && s.cur?.t !== 'skip' && (
        <div className="cmap__acts">
          <Button size="sm" variant="outline" onClick={() => p.setHead(p.refCell, { ref: p.refCell, t: 'skip' })}>
            Δεν μετριέται
          </Button>
        </div>
      )}
      <div className="field">
        <label className="field__label" htmlFor="hm-kind">
          Τι είναι αυτή η ετικέτα;
        </label>
        <Select
          id="hm-kind"
          className="ui-input"
          value={kind}
          onChange={(e: ValueEvent) => s.setKind(e.target.value as HeadKind)}
        >
          {KINDS.map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        </Select>
      </div>
      {kind === 'who' && <WhoPick settings={p.settings} row={s.row} onRow={s.setRow} />}
      {kind === 'col' && <ColPickBox settings={p.settings} c={s.colPick} />}
      {kind === 'skip' && <p className="tm__help">{SKIP_HELP}</p>}
      {(kind === 'who' || kind === 'col') && <GivesHelp s={s} />}
      {kind === 'text' ? (
        <DayText
          id="hm-txt"
          label="Κείμενο"
          text={s.text}
          setText={s.setText}
          date={p.date}
          onPut={() => p.setOwn([{ ref: p.refCell, t: 'text', text: s.text.trim() }], [])}
        />
      ) : (
        <PutButton p={p} s={s} />
      )}
      {p.grow && <GrowBox refCell={p.refCell} span={p.model.spans?.[p.refCell]} grow={p.grow} />}
    </div>
  );
}
