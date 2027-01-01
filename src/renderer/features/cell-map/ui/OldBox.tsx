// The boxes of the old texts of the form on the screens «Χάρτης…» («Παλιά κείμενα στο έντυπο»).
//
// Purpose: `OldBox` = the summary «N χωρίς απάντηση» with the cells, their proposals and the three buttons «Δέξου τις
//   προτάσεις», «Άδειασέ τα όλα», «Δείξε τα», «Όλα μένουν όπως είναι»; `OldPick` = the answer for the old cells among the selected ones: the
//   proposal first, then «Άδειο κελί» and «Μένει όπως είναι».
// Does NOT: find old cells or change the draft (model/old.ts gives the cells and the actions).
// Owner layer: renderer/features/cell-map.
// Why: a name or a date of another day that no cell of the map covers stays on the paper. The user answers every such cell
//   before «Αποθήκευση και χρήση» opens (@decision Michael 6/12, P-074, P-080, P-095). The same boxes serve the services
//   map, the Εξοδούχοι map and the ΗΚΑΙ map.
// Covering test: test/cell-map-old-screen.test.ts.
import { slotLabel, type SvcOpt } from '../../../../core/excel-in/cellMapEdit';
import { OLD_WHY, type OldCell } from '../../../../core/excel-in/cellMapOld';
import { cadreServices } from '../../../../core/excel-in/cellMapSources';
import { useStore } from '../../../shared/model';
import { Badge, Button } from '../../../shared/ui';
import { oldAmong, type OldProps } from '../model/old';

/** The proposal of an old cell in words. */
function useProposalText(svcs: SvcOpt[]) {
  const { state } = useStore();
  const cadre = cadreServices(state.settings);
  return (cell: OldCell) => (cell.keep ? 'Μένει όπως είναι' : slotLabel(cell.prop, svcs, [cell.prop], cadre, state.ownFields));
}

/** «1 παλιό κείμενο» / «N παλιά κείμενα». */
export const oldCount = (n: number): string => (n === 1 ? '1 παλιό κείμενο' : n + ' παλιά κείμενα');

/** The place of a cell: the reference, and the sheet when it is not the sheet of the map. */
const place = (cell: OldCell, main: string): string =>
  cell.ref + (cell.sheet === main ? '' : ' («' + cell.sheet + '»)');

/** The summary of the old cells with no answer; nothing when there is none. */
export function OldBox({ old, svcs = [] }: { old: OldProps; svcs?: SvcOpt[] }) {
  const text = useProposalText(svcs);
  const { cells } = old;
  if (!cells.length) return null;
  return (
    <div className="cmap__old">
      <h3 className="cmap__h">
        Παλιά κείμενα στο έντυπο: {cells.length} χωρίς απάντηση <Badge tone="warn">Θέλει απάντηση</Badge>
      </h3>
      <p className="note">
        Το έντυπο έχει ονόματα, ημερομηνίες ή αριθμούς από άλλη μέρα. Ο χάρτης δεν τα αλλάζει, αν δεν πεις τι γίνεται με
        το καθένα.
      </p>
      <ul className="cmap__oldlist cmap__oldlist--scroll">
        {cells.map((cell) => (
          <li key={cell.key}>
            <b>{place(cell, old.main)}</b> «{cell.text.slice(0, 40)}»{' '}
            <small className="muted">{OLD_WHY[cell.why]}</small>
            <small>Πρόταση: {text(cell)}</small>
          </li>
        ))}
      </ul>
      <div className="cmap__acts">
        <Button size="sm" onClick={() => old.accept(cells)}>
          Δέξου τις προτάσεις
        </Button>
        <Button size="sm" variant="outline" onClick={() => old.blank(cells)}>
          Άδειασέ τα όλα
        </Button>
        <Button size="sm" variant="ghost" onClick={old.show}>
          Δείξε τα
        </Button>
        <Button size="sm" variant="ghost" onClick={() => old.keep(cells)}>
          Όλα μένουν όπως είναι
        </Button>
      </div>
    </div>
  );
}

/**
 * The answer for the old cells among the selected cells `refs`: the proposal of the app first, then «Άδειο κελί» and
 * «Μένει όπως είναι». Nothing when none of the selected cells is old. Any other answer is the usual panel below.
 */
export function OldPick({ old, refs, svcs = [] }: { old?: OldProps; refs: string[]; svcs?: SvcOpt[] }) {
  const text = useProposalText(svcs);
  const cells = oldAmong(old, refs);
  if (!old || !cells.length) return null;
  const empty = cells.every((cell) => !cell.keep && cell.prop.t === 'text' && !cell.prop.text);
  return (
    <div className="cmap__old">
      <p className="cmap__q">Παλιό κείμενο του εντύπου</p>
      <ul className="cmap__oldlist">
        {cells.slice(0, 4).map((cell) => (
          <li key={cell.key}>
            <b>{place(cell, old.main)}</b> «{cell.text.slice(0, 40)}»{' '}
            <small className="muted">{OLD_WHY[cell.why]}</small>
            <small>Πρόταση: {text(cell)}</small>
          </li>
        ))}
      </ul>
      <div className="cmap__acts">
        {!empty && (
          <Button size="sm" onClick={() => old.accept(cells)}>
            Σωστό: δέξου {cells.length === 1 ? 'την πρόταση' : 'τις προτάσεις'}
          </Button>
        )}
        <Button size="sm" variant={empty ? undefined : 'outline'} onClick={() => old.blank(cells)}>
          Άδειο κελί
        </Button>
        {cells.every((cell) => cell.perm) && (
          <Button size="sm" variant="outline" onClick={() => old.perm(cells)}>
            Μόνιμη θέση…
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => old.keep(cells)}>
          Μένει όπως είναι
        </Button>
      </div>
    </div>
  );
}
