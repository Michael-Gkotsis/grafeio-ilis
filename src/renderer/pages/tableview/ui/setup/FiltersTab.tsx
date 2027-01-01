// The tab «Φίλτρα»: groups of conditions («και» inside a group, «ή» between groups) and limits on the lines.
//
// Purpose: `FiltersTab`.
// Does NOT: judge anybody (core/tableview) or keep the typed lines (model/useSetup.ts).
// Owner layer: renderer/pages/tableview.
// Why: a line that is not whole yet stays here while the table answers.
// Covering test: test/tableview-setup.test.ts.
import { colById, THINGS, type TableDef } from '../../../../../core/tableview';
import { useStore } from '../../../../shared/model';
import { BLANK, filterCols, type Draft, type FilterKind } from '../../../../features/table-conds';
import { MAX_CONDS, MAX_GROUPS } from '../../model/edit';
import type { Shown } from '../../model/useTable';
import type { TableviewModel } from '../../model/useTableview';
import { CondLine } from '../../../../features/table-conds';

const PASS = { person: 'στρατιώτες', day: 'μέρες', group: 'γραμμές', office: 'γραμμές' };

/** What the count of the lines that stay counts: «στρατιώτες», «όπλα»… */
const passWords = (row: TableDef['row']): string => (row.by === 'thing' ? THINGS[row.of].many : PASS[row.by]);

/** The groups of one filter with «+ Όρος» and «+ Ομάδα όρων (ή)». */
function Groups({ m, kind, shown }: { m: TableviewModel; kind: FilterKind; shown: Shown | null }) {
  const { state } = useStore();
  const groups = m.setup.lines(kind);
  const list = groups.length ? groups : [[]];
  const cols = filterCols(state, m.def, kind, m.allOffices);
  const save = (next: Draft[][]) => m.setup.setLines(kind, next);
  const at = (g: number, i: number, line: Draft | null) =>
    save(
      list
        .map((group, x) =>
          x !== g ? group : line ? group.map((l, y) => (y === i ? line : l)) : group.filter((_, y) => y !== i),
        )
        .filter((group) => group.length),
    );
  const day = shown?.answer.ref ?? '';
  return (
    <>
      {list.map((group, g) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a group has no identity but its place
        <div key={g} className="tv__group-c">
          {g > 0 && <p className="tv__or">ή</p>}
          {group.map((line, i) => (
            <CondLine
              // biome-ignore lint/suspicious/noArrayIndexKey: a line has no identity but its place
              key={i}
              line={line}
              cols={cols}
              kind={kind}
              day={day}
              gone={m.blocked.includes(line.f) ? (m.view.saved.names?.[line.f] ?? 'χωρίς όνομα') : undefined}
              def={m.def}
              onChange={(l) => at(g, i, l)}
            />
          ))}
          {group.length < MAX_CONDS && (
            <button
              type="button"
              className="tv__link"
              onClick={() => save(list.map((x, y) => (y === g ? [...x, BLANK] : x)))}
            >
              + Όρος
            </button>
          )}
        </div>
      ))}
      {groups.length > 0 && groups.length < MAX_GROUPS && (
        <button type="button" className="tv__link tv__or-add" onClick={() => save([...list, [BLANK]])}>
          + Ομάδα όρων (ή)
        </button>
      )}
    </>
  );
}

/** «21 από 139 στρατιώτες», read out when it changes. */
function Count({ shown }: { shown: Shown | null }) {
  const s = shown?.answer.shown;
  const on = shown && (shown.def.who || shown.def.rows) && s;
  return (
    <p className="tv__count-f" role="status">
      {on && (
        <>
          <b>{s.n + s.hidden}</b> από {s.of} {passWords(shown.def.row)}
        </>
      )}
    </p>
  );
}

/** The columns that have no number while filters are on. */
function Uncut({ shown }: { shown: Shown | null }) {
  const { state } = useStore();
  const ids = shown?.answer.uncut;
  if (!ids?.length) return null;
  const names = ids.map((id) => colById(state, id)?.name ?? id).join(', ');
  return <p className="tv__note">Με φίλτρα δεν έχουν αριθμό, γιατί δεν χωρίζονται σε στρατιώτες: {names}.</p>;
}

/** The tab. */
export function FiltersTab({ m, shown }: { m: TableviewModel; shown: Shown | null }) {
  const by = m.def.row.by;
  return (
    <>
      <h3 className="tv__lbl">{by === 'thing' ? 'Μένουν γραμμές όπου' : 'Μένουν όσοι'}</h3>
      <Groups m={m} kind="who" shown={shown} />
      {!m.def.cmp && (by === 'day' || by === 'group') && (
        <>
          <h3 className="tv__lbl">Γραμμές με</h3>
          <Groups m={m} kind="rows" shown={shown} />
        </>
      )}
      <Count shown={shown} />
      <Uncut shown={shown} />
    </>
  );
}
