// The step «Στο χαρτί» of «Νέα υπηρεσία» (PC.4a, mockup C7): where the new service stands on the papers and with which look.
//
// Purpose: `PlaceStep` draws the order of the app's own ΦΡΟΥΡΑ with ▲ ▼ for the new service, «Με ποια εμφάνιση» («Όπως η υπηρεσία…» or
//   «Απλή») and «Σε ποια χαρτιά» (the app's form, and the unit's own Excel when the set has one with a finished map).
// Does NOT: save (the dialog sends `addBlock` with `at`), open the map or write the unit's file.
// Owner layer: renderer/features/duty-blocks. Look: place.css (block `place`).
// Why: the step is optional; «Παράλειψη» keeps the service as it is today (last on the paper, the unit's Excel only through «Χάρτης…»).
// Covering test: test/pc4-place-screen.test.ts.
import { Button, Select, type ValueEvent } from '../../../shared/ui';
import { cx } from '../../../shared/lib/cx';
import { tipProps } from '../../../shared/lib/fieldTips';
import { EXCEL_AFTER, excelRows, fileName, newRowsText, placeQuestion, seatsText, svcValueOf } from '../model/place';
import type { PlaceState } from '../model/usePlace';

/** Props of `PlaceStep`. */
export interface PlaceStepProps {
  place: PlaceState;
  /** The name typed in the first step and the seats the new service will have. */
  name: string;
  seats: number;
  /** Prefix of the field ids. */
  id: string;
}

/** Why a move is closed: the list ends there, or the Λ/Υ-Δ/Υ is next (nothing passes it). */
const EDGE = 'Πιο πέρα δεν πάει: η λίστα τελειώνει ή ακολουθεί το Λ/Υ-Δ/Υ, που μένει στη θέση του.';

/** One line of the order list: a service of the set. */
function Row({ name, fixed }: { name: string; fixed: boolean }) {
  return (
    <li className={cx('place__item', fixed && 'place__item--fixed')}>
      <span className="place__grip" aria-hidden="true">
        ⋮⋮
      </span>
      <span className="place__name">{name}</span>
    </li>
  );
}

/** The list «Σειρά στη ΦΡΟΥΡΑ …» with the new service marked «νέα», in its place. */
function Order({ place, name }: { place: PlaceState; name: string }) {
  const here = (
    <li key="new" className="place__item place__item--new" aria-current="true">
      <span className="place__grip" aria-hidden="true">
        ⋮⋮
      </span>
      <span className="place__name">{name.trim() || 'Νέα υπηρεσία'}</span>
      <span className="place__tag">νέα</span>
      <Button
        variant="outline"
        aria-label="Πιο πάνω"
        disabled={!place.canMove(-1)}
        why={place.canMove(-1) ? undefined : EDGE}
        onClick={() => place.move(-1)}
      >
        ▲
      </Button>
      <Button
        variant="outline"
        aria-label="Πιο κάτω"
        disabled={!place.canMove(1)}
        why={place.canMove(1) ? undefined : EDGE}
        onClick={() => place.move(1)}
      >
        ▼
      </Button>
    </li>
  );
  const rows = place.shown.map((b) => <Row key={b.id} name={b.name} fixed={b.kind === 'ly'} />);
  return <ol className="place__list">{[...rows.slice(0, place.pos), here, ...rows.slice(place.pos)]}</ol>;
}

/** «Με ποια εμφάνιση»: the look of the rows on the unit's Excel. The app's own form keeps its look. */
function Look({ place, id }: { place: PlaceState; id: string }) {
  if (!place.paper) return null;
  return (
    <div className="field place__look">
      <label className="field__label" htmlFor={id + '-look'} {...tipProps('block.look')}>
        Με ποια εμφάνιση
      </label>
      <Select
        id={id + '-look'}
        className="ui-input"
        value={place.like}
        onChange={(e: ValueEvent) => place.setLook(e.target.value || 'simple')}
      >
        {place.choices.map((svc) => (
          <option key={svc.value} value={svc.value}>
            Όπως η υπηρεσία {svc.label}
          </option>
        ))}
        <option value="">Απλή: τίτλος, Νο, ώρες, όνομα</option>
      </Select>
      <span className="field__help">
        Μετράει για το Excel της μονάδας. Στο έντυπο της εφαρμογής η εμφάνιση μένει όπως είναι.
      </span>
    </div>
  );
}

/** «Σε ποια χαρτιά»: the app's form (always) and the unit's Excel. */
function Papers({ place, seats, id }: { place: PlaceState; seats: number; id: string }) {
  const { paper, like } = place;
  const under = svcValueOf(place.shown[place.pos - 1]);
  const rows = excelRows(paper, like, under);
  return (
    <fieldset className="place__papers">
      <legend className="field__label" {...tipProps('block.papers')}>
        Σε ποια χαρτιά
      </legend>
      <label className="place__paper">
        <input type="checkbox" checked disabled readOnly /> ΦΡΟΥΡΑ · το έντυπο της εφαρμογής
        <span className="place__sub">{seatsText(seats)}</span>
      </label>
      {paper && (
        <label className="place__paper">
          <input
            id={id + '-excel'}
            type="checkbox"
            checked={place.excel}
            disabled={!like}
            onChange={(e) => place.setExcel(e.target.checked)}
          />{' '}
          ΦΡΟΥΡΑ · το Excel της μονάδας
          <span className="place__sub">
            {fileName(paper.file)}
            {like && rows
              ? ' · ' + newRowsText(rows.rows, rows.under) + '. ' + EXCEL_AFTER
              : ' · διάλεξε εμφάνιση «Όπως η υπηρεσία…»'}
          </span>
        </label>
      )}
    </fieldset>
  );
}

/** The step. */
export function PlaceStep({ place, name, seats, id }: PlaceStepProps) {
  return (
    <div className="place">
      <h3 className="place__q">{placeQuestion(name)}</h3>
      <div className="field">
        <span className="field__label" {...tipProps('block.order')}>
          Σειρά στη ΦΡΟΥΡΑ
        </span>
        <Order place={place} name={name} />
      </div>
      <Look place={place} id={id} />
      <Papers place={place} seats={seats} id={id} />
    </div>
  );
}
