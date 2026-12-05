// The box «Το αρχείο άλλαξε» of the two screens «Χάρτης…» (services, ΗΚΑΙ), with the picture «Όπως ήταν».
//
// Purpose: `MovedBox` says what the app found on the new file: how many cells stayed, how many are in another place
//   («Δείξε τα», «Σωστό»), which were not found, which ΗΚΑΙ headings were not found, row changes that were not done, new
//   rows and columns; when the sheet of the map is gone it offers «Μετάφερε τον χάρτη σε αυτό το φύλλο». `WasSwitch` is
//   the choice «Το αρχείο τώρα | Όπως ήταν» above the picture and `WasPic` the picture of the earlier form.
// Does NOT: hold state (model/useMoved.ts), find cells (main does) or change the draft.
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#596, src/renderer/screens/cellMapMoved.ts; step 4a of the template map, @decision Michael
//   4/12). Until the user presses «Αποθήκευση και χρήση», the form goes out as it was before the change.
// Covering test: test/cell-map-moved-screen.test.ts.
import type { CSSProperties } from 'react';
import { Alert, Button, Segmented } from '../../../shared/ui';
import type { Zoom } from '../model/draft';
import { cellsText } from '../model/hkView';
import { linesText, newCells, shownList, wasMarks, type MovedProps } from '../model/moved';
import { SheetPic, TINT } from './SheetPic';

const PICS: { value: 'now' | 'was'; label: string }[] = [
  { value: 'now', label: 'Το αρχείο τώρα' },
  { value: 'was', label: 'Όπως ήταν' },
];
const NO_VALUES: Record<string, string> = {};
const NO_SEL: string[] = [];
const WAS_SWATCH = { '--cmap-sw': TINT.ok } as CSSProperties;

/** «Το αρχείο τώρα | Όπως ήταν» above the picture; nothing when the app has no picture of the earlier form. */
export function WasSwitch({ mv }: { mv?: MovedProps }) {
  if (!mv?.pvWas) return null;
  return (
    <Segmented
      small
      label="Ποια μορφή του εντύπου δείχνει η εικόνα"
      value={mv.was ? 'was' : 'now'}
      onChange={(value) => mv.onWas(value === 'was')}
      items={PICS}
    />
  );
}

/** The picture «Όπως ήταν»: the earlier form, green where the app wrote. It has no values and no selection. */
export function WasPic({ mv, zoom }: { mv: MovedProps; zoom: Zoom }) {
  if (!mv.pvWas) return null;
  return (
    <>
      <SheetPic pv={mv.pvWas} marks={wasMarks(mv.moved)} values={NO_VALUES} sel={NO_SEL} zoom={zoom} />
      <p className="cmap__legend">
        <span className="cmap__sw" style={WAS_SWATCH} /> Εδώ έγραφε η εφαρμογή πριν από την αλλαγή του αρχείου. Η εικόνα
        αυτή δεν αλλάζει.
      </p>
    </>
  );
}

/** The box when the sheet of the map is not in the file any more. */
function GoneBox({ mv }: { mv: MovedProps }) {
  return (
    <Alert tone="warn">
      <div className="cmap__moved">
        <b>Το αρχείο άλλαξε</b>
        <span>
          Το φύλλο «{mv.moved.gone}», που είχε ο χάρτης, δεν υπάρχει πια στο αρχείο. Αν το έντυπο είναι τώρα στο φύλλο «
          {mv.sheet}», πάτα το κουμπί και η εφαρμογή θα ψάξει εδώ τα κελιά του χάρτη. Αλλιώς διάλεξε πρώτα το σωστό
          φύλλο.
        </span>
        <span>Ώσπου να αποθηκεύσεις τον χάρτη, το έντυπο βγαίνει όπως ήταν πριν από την αλλαγή.</span>
        <div className="cmap__acts">
          <Button size="sm" onClick={mv.onSheet}>
            Μετάφερε τον χάρτη σε αυτό το φύλλο
          </Button>
        </div>
      </div>
    </Alert>
  );
}

/** The cells in another place, with «Δείξε τα» and, until the user answered, «Σωστό». */
function MovedLine({ mv }: { mv: MovedProps }) {
  const m = mv.moved;
  const seen = mv.ok || !!m.seen;
  return (
    <li className="cmap__moved-item">
      <span>
        <b>{cellsText(m.moved.length)} σε άλλη θέση.</b> {seen ? 'Τα είδες.' : 'Δες αν είναι στο σωστό σημείο.'}
      </span>
      <span className="cmap__acts">
        <Button size="sm" variant="outline" onClick={() => mv.onLook(m.moved)}>
          Δείξε τα
        </Button>
        {!seen && (
          <Button size="sm" onClick={mv.onOk}>
            Σωστό
          </Button>
        )}
      </span>
    </li>
  );
}

/** What was not carried: cells, ΗΚΑΙ headings and row changes of the map. */
function LostLines({ mv }: { mv: MovedProps }) {
  const m = mv.moved;
  const one = m.opsLost === 1;
  return (
    <>
      {m.lost.length > 0 && (
        <li className="cmap__moved-item">
          <span>
            <b>
              {cellsText(m.lost.length)} δεν {m.lost.length === 1 ? 'βρέθηκε' : 'βρέθηκαν'}:
            </b>{' '}
            {shownList(m.lost.map((x) => x.what + ' (ήταν στο ' + x.ref + ')'))}. Πες ξανά πού μπαίνουν.
          </span>
        </li>
      )}
      {m.heads.length > 0 && (
        <li className="cmap__moved-item">
          <span>
            <b>Επικεφαλίδες που δεν βρέθηκαν:</b> {shownList(m.heads.map((x) => '«' + x + '»'))}. Αν άλλαξαν όνομα, πάτα
            τη νέα ετικέτα και πες τι σημαίνει.
          </span>
        </li>
      )}
      {m.opsLost > 0 && (
        <li className="cmap__moved-item">
          <span>
            <b>{one ? '1 αλλαγή γραμμών του χάρτη δεν έγινε' : m.opsLost + ' αλλαγές γραμμών του χάρτη δεν έγιναν'}</b>{' '}
            στο νέο αρχείο. Κάνε {one ? 'την' : 'τες'} ξανά από τις «Γραμμές του εντύπου».
          </span>
        </li>
      )}
    </>
  );
}

/** The new or changed rows and columns that have text, with «Δείξε τα». Nothing when there is none. */
function NewLine({ mv }: { mv: MovedProps }) {
  const m = mv.moved;
  const fresh = newCells(m, mv.texts);
  if (!fresh.length) return null;
  const where = [
    linesText(m.rows, 'στη γραμμή ', 'στις γραμμές '),
    linesText(m.cols, 'στη στήλη ', 'στις στήλες '),
  ].filter(Boolean);
  return (
    <li className="cmap__moved-item">
      <span>Νέο ή αλλαγμένο κείμενο {where.join(' και ')}. Αν η εφαρμογή γράφει κάτι εκεί, πες το.</span>
      <span className="cmap__acts">
        <Button size="sm" variant="outline" onClick={() => mv.onLook(fresh)}>
          Δείξε τα
        </Button>
      </span>
    </li>
  );
}

/** The box above the summary of the two screens. */
export function MovedBox({ mv }: { mv: MovedProps }) {
  const m = mv.moved;
  if (m.gone) return <GoneBox mv={mv} />;
  const notCarried = m.lost.length > 0 || m.heads.length > 0 || m.opsLost > 0;
  const clean = !m.moved.length && !notCarried;
  return (
    <Alert tone={notCarried ? 'warn' : 'info'}>
      <div className="cmap__moved">
        <b>Το αρχείο άλλαξε</b>
        <span>
          Η εφαρμογή έψαξε τα κελιά του χάρτη στο νέο αρχείο. Ώσπου να πατήσεις «Αποθήκευση και χρήση», το έντυπο
          βγαίνει όπως ήταν πριν από την αλλαγή.
        </span>
        <ul className="cmap__moved-list">
          {m.same > 0 && (
            <li className="cmap__moved-item">
              <span>
                {cellsText(m.same)} στην ίδια θέση{clean ? '. Κανένα κελί δεν χάθηκε.' : '.'}
              </span>
            </li>
          )}
          {m.moved.length > 0 && <MovedLine mv={mv} />}
          <LostLines mv={mv} />
          <NewLine mv={mv} />
        </ul>
        {mv.pvWas && <span className="tm__help">Για να συγκρίνεις, πάτα «Όπως ήταν» πάνω από την εικόνα.</span>}
      </div>
    </Alert>
  );
}
