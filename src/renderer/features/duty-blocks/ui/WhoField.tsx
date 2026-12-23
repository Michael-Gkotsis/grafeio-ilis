// The field «Ποιοι την κάνουν» of the service form: soldiers, or only the cadre of one group.
//
// Purpose: `WhoField` chooses «Στρατιώτες» or «Μόνο στελέχη»; for the cadre it asks for the group of the cadre schedule and
//   the service of that group that the post counts as.
// Does NOT: save anything (the dialogs run the command) or fill the posts (core/cadre/dutyFill.ts).
// Owner layer: renderer/features/duty-blocks. Why: ported from main (#380, renderer/blockForm.ts); a file of its own, because
//   BlockForm.tsx is near its size limit.
// Covering test: test/screens-dialogs-forms.test.ts, test/cadre-service.test.ts.
import { dutyCfgOf, inGroup, personOf } from '../../../../shared/cadreDuty';
import { Alert, GoLink, Segmented, Select, type ValueEvent } from '../../../shared/ui';
import { useStore } from '../../../shared/model';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { tipProps } from '../../../shared/lib/fieldTips';
import type { BlockFormState } from '../model/useBlockForm';

/**
 * The warning when the cadre schedule has no group yet. It stands above `WhoField` on purpose: test/ux-names.test.ts reads
 * the source and wants a link text before any `field__help` text, never «Ρυθμίσεις › …» as plain text after it.
 */
function NoGroups({ link }: { link: boolean }) {
  return (
    <Alert tone="warn">
      {link ? (
        <span>
          Δεν υπάρχουν ομάδες στελεχών. Φτιάξε μία στις{' '}
          <GoLink view="cadre" params={{ cview: 'duty', cpart: 'groups' }}>
            Στελέχη › Υπηρεσίες › Ομάδες
          </GoLink>
          .
        </span>
      ) : (
        <span>Δεν υπάρχουν ομάδες στελεχών.</span>
      )}
    </Alert>
  );
}

// The whole help of «Μόνο στελέχη» as a tooltip; the line under the field is the short form (main #531).
const CADRE_TIP =
  'Το «Συμπλήρωσε αυτόματα» βάζει εδώ μόνο στελέχη της ομάδας, με τα όρια, την ανάπαυση, τις άδειες και τους ' +
  'περιορισμούς τους από τις «Υπηρεσίες στελεχών». Η σχέση είναι αμφίδρομη: όποιον βάλεις εδώ μπαίνει στο πρόγραμμα ' +
  'στελεχών με αυτή την υπηρεσία, και όποιον βάλεις στην υπηρεσία στο πρόγραμμα στελεχών γεμίζει εδώ τη θέση. Αν ' +
  'σβήσεις από τη μία πλευρά, σβήνει και από την άλλη.';

/** «Ποιοι την κάνουν» (Michael 24/11): «Μόνο στελέχη» fills the service by itself with members of the group, and it prints in the ΦΡΟΥΡΑ. */
export function WhoField({ form, id }: { form: BlockFormState; id: string }) {
  const { f, set } = form;
  const { state } = useStore();
  const cfg = dutyCfgOf(state.settings);
  const grp = cfg.groups.find((x) => x.id === f.cadreGroup);
  const members = (g: string) => state.cadreList.filter((c) => c.active && inGroup(personOf(state, c.id), g)).length;
  return (
    <div className="field" style={{ marginBottom: '12px' }}>
      <span className="field__label" {...tipProps('block.who')}>
        Ποιοι την κάνουν
      </span>
      <Segmented
        label="Ποιοι την κάνουν"
        value={f.who}
        onChange={(v: 'soldiers' | 'cadre') =>
          set(
            v === 'cadre'
              ? { who: v, only: false, cadreGroup: f.cadreGroup || (cfg.groups.length === 1 ? cfg.groups[0].id : '') }
              : { who: v },
          )
        }
        items={[
          { value: 'soldiers', label: 'Στρατιώτες' },
          { value: 'cadre', label: 'Μόνο στελέχη' },
        ]}
      />
      {f.who === 'cadre' && (
        <div className="field-row" style={{ alignItems: 'flex-end', marginTop: '8px' }}>
          <div className="field" style={{ flex: '1 1 220px' }}>
            <label className="field__label" htmlFor={id + '-g'} {...tipProps('block.cadreGroup')}>
              Ομάδα στελεχών
            </label>
            <Select
              id={id + '-g'}
              className="ui-input"
              value={f.cadreGroup}
              onChange={(e: ValueEvent) => set({ cadreGroup: e.target.value, cadreAs: '' })}
            >
              <option value="">Διάλεξε ομάδα…</option>
              {cfg.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name + ' (' + members(g.id) + ')'}
                </option>
              ))}
            </Select>
          </div>
          <div className="field" style={{ flex: '1 1 220px' }}>
            <label className="field__label" htmlFor={id + '-a'}>
              Αντιστοιχεί στην υπηρεσία στελεχών
            </label>
            <Select
              id={id + '-a'}
              className="ui-input"
              value={f.cadreAs}
              onChange={(e: ValueEvent) => set({ cadreAs: e.target.value })}
            >
              {(grp?.services || []).map((v, i) => (
                <option key={v.id} value={i === 0 && !f.cadreAs ? '' : v.id}>
                  {v.name + (v.h24 ? ' (24ωρη, ανάπαυση μετά)' : '')}
                </option>
              ))}
            </Select>
          </div>
        </div>
      )}
      {f.who === 'cadre' && (
        <span className="field__help" data-tip={CADRE_TIP}>
          Βάζει μόνο στελέχη της ομάδας, με τους περιορισμούς των «Υπηρεσιών στελεχών». Η σχέση είναι αμφίδρομη: αν
          σβήσεις από τη μία πλευρά, σβήνει και από την άλλη.
        </span>
      )}
      {f.who === 'cadre' && cfg.groups.length === 0 && <NoGroups link={dutyShows(state.settings).cadre} />}
    </div>
  );
}
