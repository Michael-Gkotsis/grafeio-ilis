// «Ρυθμίσεις › Υπηρεσίες και αργίες › Αργίες» card: the official holidays, the ones removed, and the unit's own.
// Purpose: `HolidaysCard` (10 §4β): remove the holiday that does not apply to the unit and add a local one.
// Does NOT: hold state (model/useHolidays.ts) or the rules (model/holidaysView.ts).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/settings.ts (Phase 6, S4); the markup, keys
//   and
//   text nodes are exactly what the htm version rendered. The two lists are plain functions.
// Covering test: test/screens-settings-guide.test.ts, test/settings-holidays-view.test.ts.
import type { ChangeEvent } from 'react';
import { dmy, dow } from '../../../../../shared/dates';
import { missingOf } from '../../../../shared/lib/missingOf';
import { Badge, Button, Card, DateField, Switch, type ValueEvent } from '../../../../shared/ui';
import type { HolidayRow } from '../../model/setup/holidaysView';
import { useHolidays } from '../../model/setup/useHolidays';

type HolidaysModel = ReturnType<typeof useHolidays>;

/** One holiday: day, name, official or own, and a switch «Ισχύει / Δεν ισχύει για εμάς» (UX v2 step 4, mockup 44). */
function holidayItem(m: HolidaysModel, x: HolidayRow & { on: boolean }) {
  const { today, drop, restore } = m;
  return (
    <li key={x.k} className={'hol-row' + (x.k < today ? ' muted' : '') + (x.on ? '' : ' hol-row--off')}>
      <span className="hol-row__day nw">
        {dow(x.k)} {dmy(x.k)}
      </span>
      <b className="hol-row__name">{x.v}</b>
      {x.gen ? <Badge>επίσημη</Badge> : <Badge tone="info">{x.yearly ? 'δική μας, κάθε χρόνο' : 'δική μας'}</Badge>}
      {x.gen ? (
        <Switch
          label={(x.on ? 'Ισχύει για εμάς: ' : 'Δεν ισχύει για εμάς: ') + x.v}
          tip="Αν δεν ισχύει για τη μονάδα, δεν μετρά ως αργία"
          checked={x.on}
          onChange={(on) => (on ? restore(x.k, x.v) : drop(x))}
        >
          {x.on ? 'Ισχύει για εμάς' : 'Δεν ισχύει για εμάς'}
        </Switch>
      ) : (
        <Button
          size="sm"
          variant="ghost"
          aria-label={'Σβήσε ' + x.v}
          data-tip="Σβήσε (με αναίρεση)"
          onClick={() => drop(x)}
        >
          Σβήσε
        </Button>
      )}
    </li>
  );
}

/** The holidays to show: the ones that count, and the official ones the unit removed (switch off), by date. */
function rowsOf(m: HolidaysModel): (HolidayRow & { on: boolean })[] {
  const { list, removed, today, old } = m;
  const off = removed
    .filter(([k]) => old || k >= today)
    .map(([k, v]) => ({ k, v, gen: true, on: false }) as HolidayRow & { on: boolean });
  return [...list.map((x) => ({ ...x, on: true })), ...off].sort((a, b) => a.k.localeCompare(b.k));
}

/** The form for an own holiday. */
function addForm(m: HolidaysModel) {
  const { d, setD, n, setN, add, yearly, setYearly, warn } = m;
  return (
    <>
    <div className="field-row" style={{ alignItems: 'flex-end' }}>
      <div className="field">
        <label className="field__label" htmlFor="hol-d">
          Ημερομηνία
        </label>
        <DateField id="hol-d" className="ui-input" value={d} onChange={(e: ValueEvent) => setD(e.target.value)} />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="hol-n">
          Όνομα
        </label>
        <input
          id="hol-n"
          className="ui-input"
          placeholder="π.χ. Τοπική εορτή"
          value={n}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setN(e.target.value)}
        />
      </div>
      <Switch label="Κάθε χρόνο" checked={yearly} onChange={setYearly}>
        Κάθε χρόνο
      </Switch>
      <div className="field" style={{ flex: 0 }}>
        <Button
          disabled={!d || !n.trim()}
          why={missingOf([
            ['Ημερομηνία', d],
            ['Όνομα', n.trim()],
          ])}
          onClick={add}
        >
          Πρόσθεσε
        </Button>
      </div>
    </div>
    {warn && <p className="note">{warn}</p>}
    </>
  );
}

/** «Αργίες». */
export function HolidaysCard() {
  const m = useHolidays();
  const { past, old, setOld } = m;
  return (
    <Card title="Αργίες">
      <p className="note" style={{ marginTop: 0 }}>
        Σάββατο και Κυριακή μετρούν πάντα ως αργία. Οι επίσημες αργίες (και οι κινητές από το Πάσχα) μπαίνουν μόνες τους
        κάθε χρονιά· αφαίρεσε όποια δεν ισχύει για τη μονάδα και πρόσθεσε δικές σου. Μετρούν στον έλεγχο υπηρεσιών και
        στον κανόνα «όχι αργία δύο φορές στη σειρά».
      </p>
      <ul className="hol-list">{rowsOf(m).map((x) => holidayItem(m, x))}</ul>
      {past > 0 && (
        <Button variant="link" onClick={() => setOld(!old)}>
          {old ? 'Κρύψε τις παλιές' : 'Δείξε και τις παλιές (' + past + ')'}
        </Button>
      )}
      {addForm(m)}
    </Card>
  );
}
