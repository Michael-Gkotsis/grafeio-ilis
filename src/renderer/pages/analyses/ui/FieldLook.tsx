// «Δείξε ως» and «Καλό είναι» of an own field.
//
// Purpose: `FieldLook` has the choices Αριθμός / % / Άτομα with the decimals, and Πιο πολύ / Πιο λίγο / Κοντά στον μέσο όρο.
// Does NOT: use them (the trial and the checks read `show` and `dec`; `good` is kept for the picture of a later PR).
// Owner layer: renderer/pages/analyses. Covering test: test/analyses-own-field-screen.test.ts.
import { Segmented, Select } from '../../../shared/ui';
import type { FieldDraft } from '../model/useFieldPage';

const SHOW = [
  { value: 'num', label: 'Αριθμός' },
  { value: 'pct', label: '%' },
  { value: 'people', label: 'Άτομα' },
] as const;
const GOOD = [
  { value: 'up', label: 'Πιο πολύ' },
  { value: 'down', label: 'Πιο λίγο' },
  { value: 'mid', label: 'Κοντά στον μέσο όρο' },
] as const;
const DECS = [
  { value: '0', label: 'χωρίς δεκαδικά' },
  { value: '1', label: '1 δεκαδικό' },
  { value: '2', label: '2 δεκαδικά' },
];

/** The two rows. */
export function FieldLook({ draft, set }: { draft: FieldDraft; set: (p: Partial<FieldDraft>) => void }) {
  return (
    <div className="an__look">
      <span className="an__look-label">Δείξε ως</span>
      <span className="an__look-row">
        <Segmented label="Δείξε ως" value={draft.show} onChange={(show) => set({ show })} items={[...SHOW]} />
        <Select
          className="ui-select"
          aria-label="Δεκαδικά"
          value={String(draft.dec)}
          disabled={draft.show === 'people'}
          onChange={(e) => set({ dec: Number(e.target.value) as FieldDraft['dec'] })}
        >
          {DECS.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </Select>
      </span>
      <span className="an__look-label">Καλό είναι</span>
      <span className="an__look-row">
        <Segmented
          label="Καλό είναι"
          value={draft.good ?? ''}
          onChange={(good) => set({ good: good === '' ? undefined : good })}
          items={[{ value: '', label: 'Δεν λέω' }, ...GOOD]}
        />
      </span>
    </div>
  );
}
