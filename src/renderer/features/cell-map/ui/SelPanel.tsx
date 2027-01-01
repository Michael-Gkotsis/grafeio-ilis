// The panel «what goes here» of the screen «Χάρτης…»: the selected cells and the answer for them.
//
// Purpose: `SelPanel` shows what every selected cell has now (in the map, a proposal, the text of the form, empty), lets
//   the user accept or reject the proposals, and asks what the app writes there (the answers of PanelForms.tsx and
//   ListForm.tsx; the Εξοδούχοι file has no «Άτομο υπηρεσίας»); under them, the row actions for the rows of these
//   cells (RowsBox.tsx).
// Does NOT: hold the draft (the caller does) or decide the first answer (model/usePanel.ts).
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#585, `SelPanel`). The caller gives it a `key` from the first selected cell, so the first answer
//   follows the selection.
// Covering test: test/cell-map-screen.test.ts, test/cell-map-lists-screen.test.ts, test/cell-map-outs.test.ts (render
//   and the dialog flow in jsdom).
import type { ISODate } from '../../../../core/lib/dates';
import { slotAt, slotLabel, type MapModel, type SvcOpt } from '../../../../core/excel-in/cellMapEdit';
import { cadreServices } from '../../../../core/excel-in/cellMapSources';
import { useStore } from '../../../shared/model';
import { Alert, Badge, Button, Segmented } from '../../../shared/ui';
import type { Draft } from '../model/draft';
import { NO_ROOMS, type ListGroups } from '../model/lists';
import type { RowsProps } from '../model/rows';
import { usePanel, type Kind } from '../model/usePanel';
import { ListForm } from './ListForm';
import { CadreForm, NoneForm, SeatForm, TextForm, type Apply } from './PanelForms';
import type { OldProps } from '../model/old';
import { OldPick } from './OldBox';
import { NothingHere } from './NothingHere';
import { RowsBox } from './RowsBox';

const KINDS: { value: Kind; label: string }[] = [
  { value: 'svc', label: 'Άτομο υπηρεσίας' },
  { value: 'cd', label: 'Υπηρεσία στελέχους' },
  { value: 'state', label: 'Άτομο λίστας' },
  { value: 'text', label: 'Κείμενο' },
  { value: 'none', label: 'Τίποτα' },
];
// the Εξοδούχοι file has no service seats
const OUTS_KINDS = KINDS.filter((kind) => kind.value !== 'svc' && kind.value !== 'cd');

/** Props of `SelPanel`. */
export interface SelPanelProps {
  model: Pick<MapModel, 'texts' | 'fx' | 'kind' | 'phase'>;
  svcs: SvcOpt[];
  /** The draft as the sheet on the screen sees it. */
  d: Draft;
  /** The selected cells (at least one). */
  sel: string[];
  /** The day the text preview uses (ISO). */
  date: ISODate;
  apply: Apply;
  accept: (refs: string[]) => void;
  reject: (refs: string[]) => void;
  /** The rows of the form; without it the panel shows no row actions. */
  rows?: RowsProps;
  /** The name lists «Άτομο λίστας» offers; without it the lists with no rooms. */
  lists?: ListGroups;
  /** The old texts of the form with no answer: a selected old cell shows its proposal first. */
  old?: OldProps;
}

type CadreOpts = ReturnType<typeof cadreServices>;

/** What one selected cell has now. */
function NowLine({
  refId,
  model,
  svcs,
  d,
  cadre,
}: { refId: string; cadre: CadreOpts } & Pick<SelPanelProps, 'model' | 'svcs' | 'd'>) {
  const own = useStore().state.ownFields;
  const slot = slotAt(d.slots, refId);
  const prop = slotAt(d.props, refId);
  return (
    <li>
      <b>{refId}</b>{' '}
      {slot ? (
        <Badge tone="ok">{slotLabel(slot, svcs, d.slots, cadre, own)}</Badge>
      ) : prop ? (
        <Badge tone="warn">Πρόταση: {slotLabel(prop, svcs, d.props, cadre, own)}</Badge>
      ) : model.texts[refId] ? (
        <span className="muted">κείμενο του εντύπου: «{model.texts[refId].slice(0, 40)}»</span>
      ) : (
        <span className="muted">άδειο</span>
      )}
    </li>
  );
}

/** The panel. */
export function SelPanel({ model, svcs, d, sel, date, apply, accept, reject, rows, lists, old }: SelPanelProps) {
  const outs = model.kind === 'outs';
  const { state } = useStore();
  const cadre = cadreServices(state.settings);
  const seats = svcs.flatMap((svc) => svc.seats.map((seat) => ({ k: seat.k, label: seat.label.includes(svc.label) ? seat.label : svc.label + ' · ' + seat.label })));
  const panel = usePanel({ model, svcs, d, sel, outs, cadre });
  const { refs, fx, prop, kind } = panel;
  return (
    <div className="cmap__panel">
      <h3 className="cmap__h">
        {refs.length === 1
          ? 'Κελί ' + refs[0]
          : refs.length + ' κελιά: ' + refs.slice(0, 6).join(', ') + (refs.length > 6 ? '…' : '')}
      </h3>
      <ul className="cmap__now">
        {refs.slice(0, 8).map((ref) => (
          <NowLine key={ref} refId={ref} model={model} svcs={svcs} d={d} cadre={cadre} />
        ))}
        {refs.length > 8 ? <li className="muted">… και {refs.length - 8} ακόμα</li> : null}
      </ul>
      <NothingHere refs={refs} rows={rows} />
      <OldPick old={old} refs={refs} svcs={svcs} />
      {fx.length > 0 && (
        <Alert tone="warn">
          <span>
            {fx.length === 1 ? 'Το κελί ' + fx[0] + ' έχει τύπο' : 'Τα κελιά ' + fx.join(', ') + ' έχουν τύπο'}: η
            εφαρμογή δεν γράφει ποτέ πάνω σε τύπο.
          </span>
        </Alert>
      )}
      {prop.length > 0 && (
        <div className="cmap__acts">
          <Button size="sm" onClick={() => accept(prop)}>
            Σωστό: δέξου {prop.length === 1 ? 'την πρόταση' : 'τις ' + prop.length + ' προτάσεις'}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => reject(prop)}>
            Όχι
          </Button>
        </div>
      )}
      <p className="cmap__q">Τι γράφει εδώ η εφαρμογή;</p>
      <Segmented
        small
        label="Τι γράφει εδώ η εφαρμογή"
        value={kind}
        onChange={panel.setKind}
        items={outs ? OUTS_KINDS : KINDS}
      />
      {kind === 'svc' && <SeatForm panel={panel} svcs={svcs} apply={apply} date={date} />}
      {kind === 'cd' && <CadreForm panel={panel} cadre={cadre} apply={apply} date={date} />}
      {kind === 'state' && (
        <ListForm
          slots={d.slots}
          refs={refs}
          first={panel.first}
          groups={lists || NO_ROOMS}
          apply={apply}
          date={date}
          dflt={outs ? 'out:OUT' : undefined}
        />
      )}
      {kind === 'text' && (
        <TextForm
          panel={panel}
          date={date}
          apply={apply}
          seat={outs ? undefined : { phase: model.phase, seats, slots: d.slots, oldText: model.texts[panel.refs[0]] || '' }}
        />
      )}
      {kind === 'none' && <NoneForm panel={panel} apply={apply} />}
      {rows && <RowsBox refs={refs} rows={rows} outs={outs} />}
    </div>
  );
}
