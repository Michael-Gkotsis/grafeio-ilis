// The panel of the screen «Χάρτης…» when no cell is selected: what the map has so far and what it lacks.
//
// Purpose: `Summary` shows the proposals to check, the services of the app that have seats with no cell (`MissList`: «I
//   will show cells» or «not on this form»; each line has the mark «Θέλει απάντηση», Έντυπα redesign step H), the
//   seats the user said are not on this form, the name lists of the map (ListsNote.tsx, step 5) and the row changes
//   of the form so far (`RowsNote`). The proposals are the ones of the sheet on the screen.
// Does NOT: hold the draft or change it: it calls the actions it gets.
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#585, `Summary`). `MissList` is shared with the check tab.
// Covering test: test/cell-map-screen.test.ts, test/cell-map-lists-screen.test.ts, test/cell-map-outs.test.ts (render).
import { dnTwice } from '../../../../core/excel-in/cellMapDn';
import { liveGrow, liveSkip, type MapCheck, type SvcOpt } from '../../../../core/excel-in/cellMapEdit';
import { skippedAhead } from '../../../../core/excel-in/cellMapSkip';
import { useStore } from '../../../shared/model';
import { Badge, Button, NextStep } from '../../../shared/ui';
import type { Draft } from '../model/draft';
import type { MovedProps } from '../model/moved';
import type { RowsProps } from '../model/rows';
import { ListsNote, OutsHint, SideNote } from './ListsNote';
import type { OldProps } from '../model/old';
import { MovedBox } from './MovedBox';
import { OldBox } from './OldBox';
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
              <b>{svc.label}</b>: {svc.seats.length === 1 ? '1 θέση' : svc.seats.length + ' θέσεις'} χωρίς κελί{' '}
              <Badge tone="warn">Θέλει απάντηση</Badge>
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
  /** «Σωστό, δεν μπαίνουν ποτέ»; without it the button is not shown. */
  seeSkip?: (keys: string[]) => void;
  /** The rows of the form; without it the panel says nothing about rows. */
  rows?: RowsProps;
  /** «Το αρχείο άλλαξε»; without it the panel has no such box. */
  moved?: MovedProps;
  /** The screen shows another sheet of the file (`sheet`), not the sheet of the map (`main`). */
  side?: { sheet: string; main: string };
  /** A list takes new rows or not; without it the panel does not show the lists. */
  setGrow?: (state: string, on: boolean) => void;
  /** The answer to «Οι ΔΝ είναι και στη λίστα Εξοδούχοι» (P-178); without it the panel does not ask. */
  setDn?: (fix: boolean) => void;
  /** The Εξοδούχοι file: no seats; the panel says when the map has no list yet. */
  outs?: boolean;
  /** The file has more than one sheet. */
  others?: boolean;
  /** The old texts of the form with no answer; without it the panel has no such box. */
  old?: OldProps;
}

/** The seats the user said are not on this form, per service, with «Μπαίνει» to take the answer back. */
function SkipList({
  svcs,
  d,
  setSkip,
  seeSkip,
  rows,
}: Pick<SummaryProps, 'svcs' | 'd' | 'setSkip' | 'seeSkip' | 'rows'>) {
  const { state, today } = useStore();
  // the seats that have people from today on come first: the paper will miss them (P-151)
  const ahead = skippedAhead(state, today, svcs, liveSkip(d.skip, d.slots), d.skipSeen);
  const days = new Map(ahead.map((svc) => [svc.value, svc.days || 0]));
  const skipped = svcs
    .map((svc) => ({ ...svc, seats: svc.seats.filter((seat) => d.skip.includes(seat.k)) }))
    .filter((svc) => svc.seats.length)
    .sort((a, b) => Number(days.has(b.value)) - Number(days.has(a.value)));
  return (
    <div>
      <h3 className="cmap__h">Δεν μπαίνουν σε αυτό το έντυπο</h3>
      <ul className="cmap__miss">
        {skipped.map((svc) => (
          <li key={svc.value}>
            <span>
              <b>{svc.label}</b>: {svc.seats.map((seat) => seat.label).join(', ')}
              {days.has(svc.value) && (
                <small className="muted">
                  {' '}
                  · έχουν άτομο {days.get(svc.value) === 1 ? 'σε 1 μέρα' : 'σε ' + days.get(svc.value) + ' μέρες'} από
                  σήμερα
                </small>
              )}
            </span>
            {days.has(svc.value) && rows?.onWant && (
              <Button size="sm" onClick={() => rows.onWant?.(svc.value)}>
                Βάλ' τες στο έντυπο
              </Button>
            )}
            {days.has(svc.value) && seeSkip && (
              <Button size="sm" variant="ghost" onClick={() => seeSkip(svc.seats.map((seat) => seat.k))}>
                Σωστό, δεν μπαίνουν ποτέ
              </Button>
            )}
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

/** The proposals of the sheet on the screen, with «Δέξου τις». Nothing when there is none. */
function PropsNote({ n, outs, acceptAll }: { n: number; outs?: boolean; acceptAll: () => void }) {
  if (!n) return null;
  return (
    <NextStep
      tone="warn"
      title={n + ' ' + (n === 1 ? 'πρόταση' : 'προτάσεις') + ' της εφαρμογής (κίτρινα κελιά)'}
      actions={
        <Button size="sm" onClick={acceptAll}>
          Δέξου {n === 1 ? 'την' : 'τις ' + n}
        </Button>
      }
    >
      Δες αν κάθε κελί λέει {outs ? 'τη σωστή λίστα και στήλη' : 'τη σωστή θέση'}.
    </NextStep>
  );
}

/** P-178: the map has the list «Εξοδούχοι» (it holds the ΔΝ too) and a ΔΝ list, and the user has not answered yet. */
function DnNote({ d, setDn }: { d: Draft; setDn?: (fix: boolean) => void }) {
  if (!setDn || !dnTwice(d.slots) || d.dnBoth) return null;
  return (
    <NextStep
      tone="warn"
      title="Οι ΔΝ είναι και στη λίστα «Εξοδούχοι»"
      actions={
        <>
          <Button size="sm" onClick={() => setDn(true)}>
            Ναι, άλλαξέ τη
          </Button>
          <Button size="sm" variant="outline" onClick={() => setDn(false)}>
            Όχι, να είναι και στις δύο
          </Button>
        </>
      }
    >
      Θες «Εξοδούχοι χωρίς ΔΝ»; Αλλιώς οι ΔΝ γράφονται δύο φορές και τα σύνολα του εντύπου βγαίνουν μεγαλύτερα.
    </NextStep>
  );
}

/** The panel. */
export function Summary(p: SummaryProps) {
  const { svcs, d, check, setSkip, seeSkip, pickSvc, rows, moved, side, setGrow, outs } = p;
  return (
    <div className="cmap__panel">
      {moved && <MovedBox mv={moved} />}
      {side && <SideNote sheet={side.sheet} main={side.main} />}
      <p className="tm__help">
        Πάτα ένα κελί στην εικόνα (ή σύρε πάνω σε πολλά, ή Ctrl+κλικ) και πες τι γράφει εκεί η εφαρμογή. Το αρχείο σου
        δεν αλλάζει.
      </p>
      {rows && !outs && (
        <p className="tm__help">
          Νέα υπηρεσία, νέα λίστα ή υπηρεσία του εντύπου που δεν έχεις: διάλεξε κελιά στις γραμμές της και δες «Γραμμές
          του εντύπου», κάτω από τις επιλογές.
        </p>
      )}
      <PropsNote n={d.props.filter((slot) => !slot.sheet).length} outs={outs} acceptAll={p.acceptAll} />
      <DnNote d={d} setDn={p.setDn} />
      {p.old && <OldBox old={p.old} svcs={svcs} />}
      {outs && <OutsHint slots={d.slots} props={d.props} others={!!p.others} />}
      <MissList noCell={check.noCell} names pickSvc={pickSvc} setSkip={setSkip} />
      {d.skip.length > 0 && <SkipList svcs={svcs} d={d} setSkip={setSkip} seeSkip={seeSkip} rows={rows} />}
      {!outs && !check.noCell.length && d.slots.length > 0 && (
        <NextStep tone="ok" title="Κάθε θέση της εφαρμογής έχει κελί ή απάντηση">
          Δες την καρτέλα «Έλεγχος».
        </NextStep>
      )}
      {setGrow && <ListsNote slots={d.slots} grow={liveGrow(d.grow, d.slots)} setGrow={setGrow} />}
      {rows && <RowsNote rows={rows} />}
    </div>
  );
}
