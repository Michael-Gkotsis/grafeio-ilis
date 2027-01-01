// Έντυπα › form page, «+ Πρόσθεσε στήλη»: every thing a column can show, in groups with a search; a press puts the
// column at the end and the paper marks it.
//
// Purpose: `ColAdd`.
// Does NOT: list fields (model/colRows.ts the old ones, model/xOffer.ts those of «Αναλύσεις») or keep the search
//   (model/useColsView.ts).
// Owner layer: renderer/pages/reports. Why: lists of people and tables of records add a column the same way.
// Covering test: test/reports-cols-step.test.ts, test/rec-cols.test.ts.
import { useStore } from '../../../../shared/model';
import { Button } from '../../../../shared/ui';
import { MAX_COLS, addedText, colGroups, colLetter, type FieldChoice, type FieldGroup } from '../../model/colRows';
import { colSearchSay } from '../../model/repShown';
import { recGroups, xGroups } from '../../model/xOffer';
import { colWith, colsProps, type ColsEditorProps } from './ColsEditor';

// the columns a table may have many times: each press of their name gives one more
const MANY = new Set(['col', 'blank', 'text', 'combo']);

// a press on a field of the list: a new column at the end, which becomes the open one
function addCol({ kind, cols, setCols, cv, own, x: xs, of }: ColsEditorProps, f: FieldChoice) {
  const at = MANY.has(f.k) ? -1 : cols.findIndex((c) => c.f === f.k);
  if (at >= 0) {
    cv.added(at, 'Το «' + f.name + '» είναι ήδη η στήλη ' + colLetter(at) + '.');
    return;
  }
  const mine = [...(own || []), ...(xs?.all || [])];
  const { o, ...x } =
    f.k === 'col'
      ? { f: 'col', h: 'ΣΤΗΛΗ ' + (cols.filter((c) => c.f === 'col').length + 1), o: undefined }
      : colWith(kind, f.k, f.k === 'aa' ? 'Α/Α' : '', mine, of && xs?.offered);
  setCols(
    [...cols, { ...x, w: f.k === 'aa' ? 'narrow' : 'auto', ...(o ? { o } : {}) }],
    [...cols.map((_, i) => i), -1],
  );
  cv.added(cols.length, addedText(f.name, cols.length + 1));
}

// the old fields of a list, then those of «Αναλύσεις»; the own fields stay last
function groupsOf(p: ColsEditorProps): FieldGroup[] {
  const offered = p.x?.offered || [];
  if (p.of) return recGroups(offered, p.cv.q);
  const old = colGroups(p.kind, p.cv.q, p.own, p.st);
  return [
    ...joined(
      old.filter((g) => g.id !== 'own'),
      xGroups(offered, p.cv.q),
    ),
    ...old.filter((g) => g.id === 'own'),
  ];
}

// a section with the title of an old group («Οπλισμός») goes into that group: one title once
function joined(old: FieldGroup[], more: FieldGroup[]): FieldGroup[] {
  const same = (g: FieldGroup) => more.find((m) => m.title === g.title)?.fields ?? [];
  return [
    ...old.map((g) => ({ ...g, fields: [...g.fields, ...same(g)] })),
    ...more.filter((m) => !old.some((g) => g.title === m.title)),
  ];
}

/** The list «+ Πρόσθεσε στήλη»: it takes the place of the step until «‹ Πίσω στις στήλες». */
export function ColAdd(props: ColsEditorProps) {
  const { state } = useStore();
  const p = colsProps(state, props);
  const { cols, cv } = p;
  const groups = groupsOf(p);
  const full = cols.length >= MAX_COLS;
  return (
    <div className="repick__add repcols__add">
      <div className="repick__addhead">
        <Button variant="ghost" size="sm" onClick={() => cv.setAdd(false)}>
          ‹ Πίσω στις στήλες
        </Button>
        <input
          className="ui-input repick__find"
          aria-label="Ψάξε στήλη"
          placeholder={p.of ? 'Ψάξε στήλη…' : colSearchSay(state.settings)}
          value={cv.q}
          onChange={(e) => cv.setQ(e.target.value)}
        />
      </div>
      <h3 className="repick__addtitle">Πρόσθεσε στήλη</h3>
      <p className="note" role="status">
        {cv.said ||
          (full
            ? 'Ο πίνακας έχει ' + MAX_COLS + ' στήλες. Δεν χωράει άλλη.'
            : 'Πάτα ό,τι θέλεις να γράφει το χαρτί. Η στήλη μπαίνει στο τέλος και φαίνεται αμέσως δεξιά.')}
      </p>
      {groups.map((g) => (
        <section key={g.id}>
          <h4 className="repick__gh">{g.title}</h4>
          <div className="rep-chips">
            {g.fields.map((f) => (
              <button
                key={f.k}
                type="button"
                className="ui-chip"
                aria-pressed={!MANY.has(f.k) && cols.some((c) => c.f === f.k)}
                data-tip={f.hint || undefined}
                disabled={full}
                onClick={() => addCol(p, f)}
              >
                {f.name}
              </button>
            ))}
          </div>
        </section>
      ))}
      {!groups.length && <div className="empty">Δεν βρέθηκε στήλη με αυτό το όνομα.</div>}
    </div>
  );
}
