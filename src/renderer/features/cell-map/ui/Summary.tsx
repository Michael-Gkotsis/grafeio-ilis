// The panel of the screen «Χάρτης…» when no cell is selected: what the map has so far and what it lacks.
//
// Purpose: `Summary` shows the proposals to check, the services of the app that have seats with no cell (`MissList`: «I
//   will show cells» or «not on this form»), the seats the user said are not on this form and the row changes of the
//   form so far (`RowsNote`).
// Does NOT: hold the draft or change it: it calls the actions it gets.
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#585, `Summary`). `MissList` is shared with the check tab.
// Covering test: test/cell-map-screen.test.ts (render).
import type { MapCheck, SvcOpt } from '../../../../core/excel-in/cellMapEdit';
import { Alert, Button } from '../../../shared/ui';
import type { Draft } from '../model/draft';
import type { MovedProps } from '../model/moved';
import type { RowsProps } from '../model/rows';
import { MovedBox } from './MovedBox';
import { RowsNote } from './RowsBox';

/** Props of `MissList`. */
export interface MissListProps {
  noCell: MapCheck['noCell'];
  /** Also names the first seats without a cell. */
  names?: boolean;
  /** «Θα δείξω κελιά»: the user will pick the cells of this service on the picture. */
  pickSvc: (value: string) => void;
  /** Marks seats as «not on this form» (`on`) or takes the mark off. */
  setSkip: (keys: string[], on: boolean) => void;
}

/** «Η εφαρμογή έχει, το έντυπο όχι»: one line per service with seats that have no cell. Nothing when there is none. */
export function MissList({ noCell, names, pickSvc, setSkip }: MissListProps) {
  if (!noCell.length) return null;
  return (
    <div>
      <h3 className="cmap__h">Η εφαρμογή έχει, το έντυπο όχι</h3>
      <ul className="cmap__miss">
        {noCell.map((svc) => (
          <li key={svc.value}>
            <span>
              <b>{svc.label}</b>: {svc.seats.length === 1 ? '1 θέση' : svc.seats.length + ' θέσεις'} χωρίς κελί
              {names && (
                <small className="muted">
                  {' '}
                  {svc.seats
                    .slice(0, 4)
                    .map((seat) => seat.label)
                    .join(', ')}
                  {svc.seats.length > 4 ? '…' : ''}
                </small>
              )}
            </span>
            <span className="cmap__acts">
              <Button size="sm" variant="outline" onClick={() => pickSvc(svc.value)}>
                Θα δείξω κελιά
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  setSkip(
                    svc.seats.map((seat) => seat.k),
                    true,
                  )
                }
              >
                Δεν μπαίνει σε αυτό το έντυπο
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Props of `Summary`. */
export interface SummaryProps extends Pick<MissListProps, 'pickSvc' | 'setSkip'> {
  svcs: SvcOpt[];
  d: Draft;
  check: MapCheck;
  acceptAll: () => void;
  /** The rows of the form; without it the panel says nothing about rows. */
  rows?: RowsProps;
  /** «Το αρχείο άλλαξε»; without it the panel has no such box. */
  moved?: MovedProps;
}

/** The seats the user said are not on this form, per service, with «Μπαίνει» to take the answer back. */
function SkipList({ svcs, d, setSkip }: Pick<SummaryProps, 'svcs' | 'd' | 'setSkip'>) {
  const skipped = svcs
    .map((svc) => ({ ...svc, seats: svc.seats.filter((seat) => d.skip.includes(seat.k)) }))
    .filter((svc) => svc.seats.length);
  return (
    <div>
      <h3 className="cmap__h">Δεν μπαίνουν σε αυτό το έντυπο</h3>
      <ul className="cmap__miss">
        {skipped.map((svc) => (
          <li key={svc.value}>
            <span>
              <b>{svc.label}</b>: {svc.seats.map((seat) => seat.label).join(', ')}
            </span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                setSkip(
                  svc.seats.map((seat) => seat.k),
                  false,
                )
              }
            >
              Μπαίνει
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The panel. */
export function Summary({ svcs, d, check, acceptAll, setSkip, pickSvc, rows, moved }: SummaryProps) {
  const n = d.props.length;
  return (
    <div className="cmap__panel">
      {moved && <MovedBox mv={moved} />}
      <p className="tm__help">
        Πάτα ένα κελί στην εικόνα (ή σύρε πάνω σε πολλά, ή Ctrl+κλικ) και πες τι γράφει εκεί η εφαρμογή. Το αρχείο σου
        δεν αλλάζει.
      </p>
      {rows && (
        <p className="tm__help">
          Νέα υπηρεσία, νέα λίστα ή υπηρεσία του εντύπου που δεν έχεις: διάλεξε κελιά στις γραμμές της και δες «Γραμμές
          του εντύπου», κάτω από τις επιλογές.
        </p>
      )}
      {n > 0 && (
        <Alert tone="warn">
          <span>
            <b>
              {n} {n === 1 ? 'πρόταση' : 'προτάσεις'}
            </b>{' '}
            της εφαρμογής (κίτρινα κελιά). Δες αν κάθε κελί λέει τη σωστή θέση.
          </span>
          <Button size="sm" onClick={acceptAll}>
            Δέξου {n === 1 ? 'την' : 'τις ' + n}
          </Button>
        </Alert>
      )}
      <MissList noCell={check.noCell} names pickSvc={pickSvc} setSkip={setSkip} />
      {d.skip.length > 0 && <SkipList svcs={svcs} d={d} setSkip={setSkip} />}
      {!check.noCell.length && d.slots.length > 0 && (
        <Alert tone="ok">
          <span>Κάθε θέση της εφαρμογής έχει κελί ή απάντηση. Δες την καρτέλα «Έλεγχος».</span>
        </Alert>
      )}
      {rows && <RowsNote rows={rows} />}
    </div>
  );
}
