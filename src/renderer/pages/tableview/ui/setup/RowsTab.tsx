// The tab «Γραμμές»: what one row is, the closing lines and the rows hidden by hand.
//
// Purpose: `RowsTab`.
// Does NOT: change the definition itself (model/edit.ts through model/useSetup.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-setup.test.ts.
import { defaultEnds } from '../../../../../core/tableview/ends';
import type { EndKey, GroupKey, RowSpec } from '../../../../../core/tableview';
import { roomsOn } from '../../../../../core/model/roomNames';
import { useStore } from '../../../../shared/model';
import { Select } from '../../../../shared/ui';
import { firstGroup, setEnds, showAll } from '../../model/edit';
import { GROUP_HEAD } from '../../model/grid';
import type { TableviewModel } from '../../model/useTableview';

const ENDS: { key: EndKey; label: string }[] = [
  { key: 'total', label: 'Σύνολο' },
  { key: 'mean', label: 'Μέσος όρος' },
  { key: 'min', label: 'Μικρότερο' },
  { key: 'max', label: 'Μεγαλύτερο' },
];

/** The groups the unit can split by. */
function useGroups(): GroupKey[] {
  const { state } = useStore();
  const rooms = roomsOn(state.settings);
  return (Object.keys(GROUP_HEAD) as GroupKey[]).filter((k) => rooms || (k !== 'room' && k !== 'platoon'));
}

function Kinds({ m }: { m: TableviewModel }) {
  const { state } = useStore();
  const by = m.def.row.by;
  const kinds: { by: RowSpec['by']; label: string; row: RowSpec }[] = [
    { by: 'person', label: 'Στρατιώτης', row: { by: 'person' } },
    { by: 'group', label: 'Ομάδα', row: { by: 'group', key: firstGroup(state) } },
    { by: 'day', label: 'Μέρα', row: { by: 'day' } },
    { by: 'office', label: m.allOffices ? 'Γραφείο' : 'Όλο το γραφείο', row: { by: 'office' } },
  ];
  return (
    <fieldset className="tv__chips tv__kinds" aria-label="Μια γραμμή είναι">
      {kinds.map((k) => (
        <button
          key={k.by}
          type="button"
          className="tv__chip"
          aria-pressed={k.by === by}
          onClick={() => k.by !== by && m.setup.setRow(k.row)}
        >
          {k.label}
        </button>
      ))}
    </fieldset>
  );
}

function GroupSelect({ m }: { m: TableviewModel }) {
  const groups = useGroups();
  const row = m.def.row;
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
          const key = e.target.value as GroupKey | '';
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
      {ENDS.map((e) => {
        const closed = byDay && e.key === 'total';
        return (
          <label key={e.key} className="tv__tick">
            <input
              type="checkbox"
              checked={on.includes(e.key) && !closed}
              disabled={closed}
              onChange={(ev) =>
                m.setup.change((d) => setEnds(d, ev.target.checked ? [...on, e.key] : on.filter((k) => k !== e.key)))
              }
            />
            <span>{e.label}</span>
          </label>
        );
      })}
      {byDay && <p className="tv__note">Οι αριθμοί μιας μέρας δεν αθροίζονται</p>}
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
      <GroupSelect m={m} />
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
