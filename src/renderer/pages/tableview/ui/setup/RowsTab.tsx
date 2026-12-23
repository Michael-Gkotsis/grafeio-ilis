// The tab «Γραμμές»: what one row is, the closing lines and the rows hidden by hand.
//
// Purpose: `RowsTab`.
// Does NOT: change the definition itself (model/edit.ts through model/useSetup.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-setup.test.ts.
import { defaultEnds } from '../../../../../core/tableview/ends';
import { thingCols, THINGS, type LineGroup, type RowSpec, type ThingKey } from '../../../../../core/tableview';
import { roomsOn } from '../../../../../core/model/roomNames';
import { useStore } from '../../../../shared/model';
import { Select } from '../../../../shared/ui';
import { endChoices, firstGroup, showAll, toggleEnd } from '../../model/edit';
import { colShown, rowShown } from '../../model/shownCols';
import { offeredThings } from '../../model/things';
import { GROUP_HEAD } from '../../model/grid';
import type { TableviewModel } from '../../model/useTableview';

/** The groups the unit can split by. */
function useGroups(): LineGroup[] {
  const { state } = useStore();
  const rooms = roomsOn(state.settings);
  return (Object.keys(GROUP_HEAD) as LineGroup[]).filter((k) => rooms || (k !== 'room' && k !== 'platoon'));
}

/** A week and a month are rows of days of another size. */
const kindKey = (row: RowSpec): string => (row.by === 'day' ? 'day:' + (row.step ?? '') : row.by);

function Kinds({ m }: { m: TableviewModel }) {
  const { state } = useStore();
  const on = kindKey(m.def.row);
  const kinds: { label: string; row: RowSpec }[] = [
    { label: 'Στρατιώτης', row: { by: 'person' } },
    { label: 'Ομάδα', row: { by: 'group', key: firstGroup(state) } },
    { label: 'Μέρα', row: { by: 'day' } },
    { label: 'Εβδομάδα', row: { by: 'day', step: 'week' } },
    { label: 'Μήνας', row: { by: 'day', step: 'month' } },
    { label: m.allOffices ? 'Γραφείο' : 'Όλο το γραφείο', row: { by: 'office' } },
  ];
  return (
    <fieldset className="tv__chips tv__kinds" aria-label="Μια γραμμή είναι">
      {kinds
        .filter((k) => rowShown(state.settings, k.row))
        .map((k) => (
          <button
            key={k.label}
            type="button"
            className="tv__chip"
            aria-pressed={kindKey(k.row) === on}
            onClick={() => kindKey(k.row) !== on && m.setup.setRow(k.row)}
          >
            {k.label}
          </button>
        ))}
    </fieldset>
  );
}

/** The other things a row can be; only those the unit has. */
function ThingKinds({ m }: { m: TableviewModel }) {
  const { state } = useStore();
  const row = m.def.row;
  const current = row.by === 'thing' ? row.of : undefined;
  const list = offeredThings(state, current);
  if (!list.length) return null;
  return (
    <>
      <h3 className="tv__lbl">Κάτι άλλο</h3>
      <fieldset className="tv__chips tv__kinds" aria-label="Κάτι άλλο">
        {list.map((of: ThingKey) => (
          <button
            key={of}
            type="button"
            className="tv__chip"
            aria-pressed={of === current}
            onClick={() => of !== current && m.setup.setRow({ by: 'thing', of })}
          >
            {THINGS[of].head}
          </button>
        ))}
      </fieldset>
    </>
  );
}

/** «Κάτω από γραμμές ομάδας» and «Μόνο οι ομάδες» of a thing. */
function ThingGroups({ m, row }: { m: TableviewModel; row: Extract<RowSpec, { by: 'thing' }> }) {
  const { state } = useStore();
  const cols = thingCols(state, row.of).filter((c) => c.split && colShown(state.settings, c));
  const set = (under: string, fold: boolean) =>
    m.setup.setRow({ by: 'thing', of: row.of, ...(under ? { under, ...(fold ? { fold: true as const } : {}) } : {}) });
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

function GroupSelect({ m }: { m: TableviewModel }) {
  const groups = useGroups();
  const row = m.def.row;
  if (row.by === 'thing') return <ThingGroups m={m} row={row} />;
  if (row.by !== 'person' && row.by !== 'group') return null;
  const under = row.by === 'person';
  const label = under ? 'Κάτω από γραμμές ομάδας' : 'Ομάδες κατά';
  const value = row.by === 'group' ? row.key : (row.under ?? '');
  return (
    <>
      <h3 className="tv__lbl">{label}</h3>
      <Select
        aria-label={label}
        value={value}
        onChange={(e) => {
          const key = e.target.value as LineGroup | '';
          if (under) m.setup.setRow(key ? { by: 'person', under: key } : { by: 'person' });
          else if (key) m.setup.setRow({ by: 'group', key });
        }}
      >
        {under && <option value="">Χωρίς ομάδες</option>}
        {groups.map((k) => (
          <option key={k} value={k}>
            {GROUP_HEAD[k]}
          </option>
        ))}
      </Select>
    </>
  );
}

function Ends({ m }: { m: TableviewModel }) {
  const on = defaultEnds(m.def);
  const byDay = m.def.row.by === 'day';
  return (
    <>
      <h3 className="tv__lbl">Στο τέλος του πίνακα</h3>
      {endChoices(m.def).map((e) => (
        <label key={e.key} className="tv__tick">
          <input
            type="checkbox"
            checked={on.includes(e.key) && !e.closed}
            disabled={e.closed}
            onChange={(ev) => m.setup.change((d) => toggleEnd(d, e.key, ev.target.checked))}
          />
          <span>{e.label}</span>
        </label>
      ))}
      {byDay && <p className="tv__note">Οι αριθμοί μιας μέρας δεν αθροίζονται</p>}
    </>
  );
}

/** «Δικές μου γραμμές»: the own rows of the table, each with «Άλλαξε». */
function OwnRows({ m }: { m: TableviewModel }) {
  const rows = m.def.ownRows ?? [];
  if (!rows.length) return null;
  return (
    <>
      <h3 className="tv__lbl">{m.def.turned ? 'Δικές μου στήλες' : 'Δικές μου γραμμές'}</h3>
      <ul className="tv__clist">
        {rows.map((r) => (
          <li key={r.id} className="tv__ownrow" data-ownrow={r.id}>
            <span>{r.name}</span>
            <button
              type="button"
              className="tv__link"
              aria-label={'Άλλαξε: ' + r.name}
              onClick={() => m.open({ k: 'ownRow', id: r.id })}
            >
              Άλλαξε
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The tab. */
export function RowsTab({ m }: { m: TableviewModel }) {
  const hidden = m.def.hide?.length ?? 0;
  return (
    <>
      <h3 className="tv__lbl">Μια γραμμή είναι</h3>
      <Kinds m={m} />
      <ThingKinds m={m} />
      <GroupSelect m={m} />
      {!m.def.cmp && <OwnRows m={m} />}
      <Ends m={m} />
      {hidden > 0 && (
        <p className="tv__hidden">
          Γραμμές που έκρυψες με το χέρι: <b>{hidden}</b>
          <button type="button" className="tv__link" onClick={() => m.setup.change(showAll)}>
            Δείξε τες
          </button>
        </p>
      )}
    </>
  );
}
