// The tab «Ποιους»: what one row is (a group, one by one, time), rows or columns, and the folded rest.
//
// Purpose: `RowsTab`.
// Does NOT: change the definition itself (model/edit.ts through model/useSetup.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-setup.test.ts.
import { defaultEnds } from '../../../../../core/tableview/ends';
import {
  groupFields,
  groupWords,
  ownKeyOf,
  READY_GROUPS,
  thingCols,
  THINGS,
  type LineGroup,
  type RowSpec,
  type ThingKey,
} from '../../../../../core/tableview';
import { roomsOn } from '../../../../../core/model/roomNames';
import { useStore } from '../../../../shared/model';
import { Select } from '../../../../shared/ui';
import { fnShown } from '../../../../shared/lib/functions';
import { endChoices, setTurned, showAll, toggleEnd } from '../../model/edit';
import type { Hand } from '../../model/hand';
import { useOfficeWords } from '../../model/officeWords';
import { type Choice, PickGrid } from './PickGrid';
import { colShown, rowShown } from '../../model/shownCols';
import { offeredThings } from '../../model/things';

/** The groups the unit can split by: the ready ones and its own fields (over «Όλη η Μονάδα» only the common ones). */
function useGroups(allOffices: boolean | undefined): { ready: LineGroup[]; own: LineGroup[] } {
  const { state } = useStore();
  const rooms = roomsOn(state.settings);
  const all = Object.keys(READY_GROUPS) as LineGroup[];
  const ready = all.filter((k) => rooms || (k !== 'room' && k !== 'platoon'));
  const own = groupFields(state).filter((f) => f.common || !allOffices);
  return { ready, own: own.map(ownKeyOf) };
}

const STATUS_TITLE = 'Καταστάσεις και υπηρεσίες';

/** The buttons of the things under their three words, in the order shown; «Στρατιώτες» leads «Άτομα». */
const THING_GROUPS: [string, ThingKey[]][] = [
  ['Άτομα', ['cadre']],
  [STATUS_TITLE, ['status', 'seat', 'out', 'req', 'smove', 'end', 'cduty', 'cabs', 'cmeas']],
  ['Υλικό και γραφείο', ['weapon', 'place', 'wmove', 'vehicle', 'material', 'aev', 'room', 'bed', 'locker', 'note']],
];

/** A week and a month are rows of days of another size. */
const kindKey = (row: RowSpec): string => (row.by === 'day' ? 'day:' + (row.step ?? '') : row.by);

/** One button of a kind of row. */
function useChoose(hand: Hand) {
  const { state } = useStore();
  const now = hand.def.row;
  return (label: string, row: RowSpec, same = kindKey(row) === kindKey(now)): Choice[] => {
    const on = same && !hand.unset;
    return rowShown(state.settings, row) ? [{ id: label, label, on, pick: () => !on && hand.setRow(row) }] : [];
  };
}

function Kinds({ hand }: { hand: Hand }) {
  const { state } = useStore();
  const row = hand.def.row;
  const offices = useOfficeWords().Many;
  const choose = useChoose(hand);
  const groups = useGroups(hand.allOffices);
  const of = row.by === 'thing' ? row.of : undefined;
  const things = offeredThings(state, of);
  const whole = hand.allOffices || hand.offices ? offices : 'Όλο το γραφείο';
  const group = (key: LineGroup) =>
    choose(groupWords(state, key).many, { by: 'group', key }, row.by === 'group' && row.key === key);
  return (
    <>
      <PickGrid title="Ομάδες" choices={[...choose(whole, { by: 'office' }), ...groups.ready.flatMap(group)]} />
      {groups.own.length > 0 && <PickGrid title="Δικά μου πεδία" choices={groups.own.flatMap(group)} />}
      {THING_GROUPS.map(([title, kinds]) => (
        <PickGrid
          key={title}
          // with the duties closed the title does not name them
          title={title === STATUS_TITLE && !fnShown(state.settings, 'guard') ? 'Καταστάσεις' : title}
          choices={[
            ...(title === 'Άτομα' ? choose('Στρατιώτες', { by: 'person' }) : []),
            ...kinds
              .filter((t) => things.includes(t))
              .map((t) => ({
                id: t,
                label: THINGS[t].title,
                on: t === of && !hand.unset,
                pick: () => (t !== of || hand.unset) && hand.setRow({ by: 'thing', of: t }),
              })),
          ]}
        />
      ))}
      <PickGrid
        title="Χρόνος"
        choices={[
          ...choose('Μέρες', { by: 'day' }),
          ...choose('Εβδομάδες', { by: 'day', step: 'week' }),
          ...choose('Μήνες', { by: 'day', step: 'month' }),
        ]}
      />
    </>
  );
}

/** «Μπαίνουν»: the chosen ones are the rows, or (turned) the columns. A comparison has its own shape. */
function Where({ hand }: { hand: Hand }) {
  if (hand.def.cmp || hand.unset) return null;
  const turned = !!hand.def.turned;
  const way = (label: string, t: boolean) => (
    <button
      type="button"
      className="tv__pick"
      aria-pressed={turned === t}
      onClick={() => turned !== t && hand.change((d) => setTurned(d, t))}
    >
      {label}
    </button>
  );
  return (
    <fieldset className="tv__where" aria-label="Μπαίνουν">
      <span>Μπαίνουν</span>
      {way('Στις γραμμές', false)}
      {way('Στις στήλες', true)}
    </fieldset>
  );
}

/** «Κάτω από γραμμές ομάδας» and «Μόνο οι ομάδες» of a thing. */
function ThingGroups({ hand, row }: { hand: Hand; row: Extract<RowSpec, { by: 'thing' }> }) {
  const { state } = useStore();
  const cols = thingCols(state, row.of).filter((c) => c.split && colShown(state.settings, c));
  const set = (under: string, fold: boolean) =>
    hand.setRow({ by: 'thing', of: row.of, ...(under ? { under, ...(fold ? { fold: true as const } : {}) } : {}) });
  if (!cols.length) return null;
  return (
    <>
      <h3 className="tv__lbl">Κάτω από γραμμές ομάδας</h3>
      <Select
        aria-label="Κάτω από γραμμές ομάδας"
        value={row.under ?? ''}
        onChange={(e) => set(e.target.value, !!row.fold)}
      >
        <option value="">Χωρίς ομάδες</option>
        {cols.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
      {row.under && (
        <label className="tv__tick">
          <input type="checkbox" checked={!!row.fold} onChange={(e) => set(row.under!, e.target.checked)} />
          <span>Μόνο οι ομάδες</span>
        </label>
      )}
    </>
  );
}

/** The group rows above the soldiers or the things. */
function GroupSelect({ hand }: { hand: Hand }) {
  const { state } = useStore();
  const groups = useGroups(hand.allOffices);
  const row = hand.def.row;
  if (row.by === 'thing') return <ThingGroups hand={hand} row={row} />;
  if (row.by !== 'person') return null;
  const label = 'Κάτω από γραμμές ομάδας';
  const option = (k: LineGroup) => (
    <option key={k} value={k}>
      {groupWords(state, k).head}
    </option>
  );
  return (
    <>
      <h3 className="tv__lbl">{label}</h3>
      <Select
        aria-label={label}
        value={row.under ?? ''}
        onChange={(e) => {
          const key = e.target.value as LineGroup | '';
          hand.setRow(key ? { by: 'person', under: key } : { by: 'person' });
        }}
      >
        <option value="">Χωρίς ομάδες</option>
        {groups.ready.map(option)}
        {groups.own.length > 0 && <optgroup label="Δικά μου πεδία">{groups.own.map(option)}</optgroup>}
      </Select>
    </>
  );
}

function Ends({ hand }: { hand: Hand }) {
  const on = defaultEnds(hand.def);
  const byDay = hand.def.row.by === 'day';
  return (
    <>
      {endChoices(hand.def).map((e) => (
        <label key={e.key} className="tv__tick">
          <input
            type="checkbox"
            checked={on.includes(e.key) && !e.closed}
            disabled={e.closed}
            onChange={(ev) => hand.change((d) => toggleEnd(d, e.key, ev.target.checked))}
          />
          <span>{e.label}</span>
        </label>
      ))}
      {byDay && <p className="tv__note">Οι αριθμοί μιας μέρας δεν αθροίζονται</p>}
    </>
  );
}

/** «Δικές μου γραμμές»: the own rows of the table, each with «Άλλαξε». */
function OwnRows({ hand, onEditRow }: WhoProps) {
  const rows = hand.def.ownRows ?? [];
  if (!rows.length) return null;
  return (
    <>
      <h3 className="tv__lbl">{hand.def.turned ? 'Δικές μου στήλες' : 'Δικές μου γραμμές'}</h3>
      <ul className="tv__clist">
        {rows.map((r) => (
          <li key={r.id} className="tv__ownrow" data-ownrow={r.id}>
            <span>{r.name}</span>
            <button type="button" className="tv__link" aria-label={'Άλλαξε: ' + r.name} onClick={() => onEditRow(r.id)}>
              Άλλαξε
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The closing lines, the own rows of an old view and the rows hidden by hand, folded. */
function Rest({ hand, onEditRow }: WhoProps) {
  const hidden = hand.def.hide?.length ?? 0;
  return (
    <details className="tv__more" open={hidden > 0 || undefined}>
      <summary>Στο τέλος του πίνακα</summary>
      {!hand.def.cmp && <OwnRows hand={hand} onEditRow={onEditRow} />}
      <Ends hand={hand} />
      {hidden > 0 && (
        <p className="tv__hidden">
          Γραμμές που έκρυψες με το χέρι: <b>{hidden}</b>
          <button type="button" className="tv__link" onClick={() => hand.change(showAll)}>
            Δείξε τες
          </button>
        </p>
      )}
    </details>
  );
}

/** Props of `RowsTab`. */
export interface WhoProps {
  hand: Hand;
  /** «Άλλαξε» of an own row of the table. */
  onEditRow: (id: string) => void;
}

/** The tab. */
export function RowsTab({ hand, onEditRow }: WhoProps) {
  return (
    <>
      <h3 className="tv__ask" tabIndex={-1}>
        Ποιους θέλεις να συγκρίνεις;
      </h3>
      <Kinds hand={hand} />
      <Where hand={hand} />
      {!hand.unset && <GroupSelect hand={hand} />}
      {!hand.guide && <Rest hand={hand} onEditRow={onEditRow} />}
    </>
  );
}
