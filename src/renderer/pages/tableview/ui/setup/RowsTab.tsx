// The tab «Ποιους»: what one row is (a group, one by one, time), rows or columns, and the folded rest.
//
// Purpose: `RowsTab`.
// Does NOT: change the definition itself (model/edit.ts through model/useSetup.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-setup.test.ts.
import { belowTier, tierOf, tierRow } from '../../../../../core/org/tiers';
import { defaultEnds } from '../../../../../core/tableview/ends';
import { thingCols, type LineGroup, type RowSpec, type ThingKey } from '../../../../../core/tableview';
import { roomsOn } from '../../../../../core/model/roomNames';
import { useOrg, useStore } from '../../../../shared/model';
import { Select } from '../../../../shared/ui';
import { endChoices, setTurned, showAll, toggleEnd } from '../../model/edit';
import type { Hand } from '../../model/hand';
import { type Choice, PickGrid } from './PickGrid';
import { colShown, rowShown } from '../../model/shownCols';
import { offeredThings } from '../../model/things';
import { GROUP_HEAD } from '../../model/grid';

/** The groups the unit can split by. */
function useGroups(): LineGroup[] {
  const { state } = useStore();
  const rooms = roomsOn(state.settings);
  return (Object.keys(GROUP_HEAD) as LineGroup[]).filter((k) => rooms || (k !== 'room' && k !== 'platoon'));
}

/** The groups as the user says them. */
const MANY: Record<LineGroup, string> = {
  platoon: 'Ουλαμοί',
  room: 'Θάλαμοι',
  esso: 'ΕΣΣΟ',
  rank: 'Βαθμοί',
  si: 'Σ.Ι.',
  eid: 'Ειδικότητες',
  spec: 'Ο/Σ',
  post: 'Πόστα',
  role: 'Ρόλοι',
};

const THING_MANY: Record<ThingKey, string> = {
  cadre: 'Στελέχη',
  weapon: 'Όπλα',
  vehicle: 'Οχήματα',
  status: 'Καταστάσεις',
  seat: 'Υπηρεσίες',
  wmove: 'Κινήσεις όπλων',
  out: 'Έξοδοι',
};

/** The things in the order of the buttons: cadre, weapons and vehicles first. */
const THING_ORDER = Object.keys(THING_MANY) as ThingKey[];

/** «Λόχοι», «Μονάδες»: the offices below the own office. */
function useOfficesWord(): string {
  const self = useOrg().org?.self;
  const below = self ? belowTier(tierOf(self)) : null;
  const word = tierRow(below ?? 30).lower.many;
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/** A week and a month are rows of days of another size. */
const kindKey = (row: RowSpec): string => (row.by === 'day' ? 'day:' + (row.step ?? '') : row.by);

/** One button of a kind of row. */
function useChoose(hand: Hand) {
  const { state } = useStore();
  const now = hand.def.row;
  return (label: string, row: RowSpec, on = kindKey(row) === kindKey(now)): Choice[] =>
    rowShown(state.settings, row) ? [{ id: label, label, on, pick: () => !on && hand.setRow(row) }] : [];
}

function Kinds({ hand }: { hand: Hand }) {
  const { state } = useStore();
  const row = hand.def.row;
  const offices = useOfficesWord();
  const choose = useChoose(hand);
  const groups = useGroups();
  const of = row.by === 'thing' ? row.of : undefined;
  const things = offeredThings(state, of);
  const whole = hand.allOffices ? offices : 'Όλο το γραφείο';
  return (
    <>
      <PickGrid
        title="Ομάδες"
        choices={[
          ...choose(whole, { by: 'office' }),
          ...(Object.keys(MANY) as LineGroup[])
            .filter((k) => groups.includes(k))
            .flatMap((key) => choose(MANY[key], { by: 'group', key }, row.by === 'group' && row.key === key)),
        ]}
      />
      <PickGrid
        title="Έναν έναν"
        choices={[
          ...choose('Στρατιώτες', { by: 'person' }),
          ...THING_ORDER.filter((t) => things.includes(t)).map((t) => ({
            id: t,
            label: THING_MANY[t],
            on: t === of,
            pick: () => t !== of && hand.setRow({ by: 'thing', of: t }),
          })),
        ]}
      />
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
  if (hand.def.cmp) return null;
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
  const groups = useGroups();
  const row = hand.def.row;
  if (row.by === 'thing') return <ThingGroups hand={hand} row={row} />;
  if (row.by !== 'person') return null;
  const label = 'Κάτω από γραμμές ομάδας';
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
        {groups.map((k) => (
          <option key={k} value={k}>
            {GROUP_HEAD[k]}
          </option>
        ))}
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
      <h3 className="tv__ask">Ποιους θέλεις να συγκρίνεις;</h3>
      <Kinds hand={hand} />
      <Where hand={hand} />
      <GroupSelect hand={hand} />
      <Rest hand={hand} onEditRow={onEditRow} />
    </>
  );
}
