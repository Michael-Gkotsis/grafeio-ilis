// Έντυπα › form page, «Ποια μπαίνουν» of a table of records of an office with offices below: «Από ποια γραφεία» and
// «Ο πίνακας» (one table with the column «Γραφείο», or one for each office).
//
// Purpose: `RecOffices`.
// Does NOT: count (model/useOfficeRows.ts asks main) or change the form (model/recOffices.ts says what a tick does,
//   the page puts it).
// Owner layer: renderer/pages/reports. Why: a part of its own, so a company sees the step as before.
// Covering test: test/rec-offices-screen.test.ts.
import type { CSSProperties } from 'react';
import type { RecDef, RecOffices as Choice } from '../../../../../core/reports/recTypes';
import { tierOf, tierRow } from '../../../../../core/org/tiers';
import type { RepOffice } from '../../../../../shared/ipc/repOffices';
import { manyOffices, useOrg, useStore } from '../../../../shared/model';
import { Button, Segmented } from '../../../../shared/ui';
import { cameWords, choose, isAll, storedSay, ticked, toggle } from '../../model/recOffices';
import type { OfficeAnswer } from '../../model/useOfficeRows';

const MY = { m: 'Ο δικός μου ', f: 'Η δική μου ', n: 'Το δικό μου ' } as const;

/** Props of `RecOffices`. `answer` = what main said for this table; `set` takes the choice (none = own office only). */
export interface RecOfficesProps {
  rec: RecDef;
  answer?: OfficeAnswer;
  set: (offices: Choice | undefined) => void;
}

interface ListProps extends RecOfficesProps {
  all: RepOffice[];
  own: string;
}

const EVERY = 'Όλα τα γραφεία';

function OfficeList({ rec, set, all, own }: ListProps) {
  const { today } = useStore();
  const on = ticked(rec.offices, all);
  const whole = isAll(rec.offices);
  return (
    <ul className="reprec__offices" aria-label="Από ποια γραφεία">
      <li>
        <label>
          <input
            type="checkbox"
            checked={whole}
            onChange={() =>
              set(whole ? choose(new Set(), all, rec.offices?.each) : { ...(rec.offices?.each ? { each: true } : {}) })
            }
          />
          <span>{EVERY}</span>
        </label>
        <small>και όσα μπουν αργότερα</small>
      </li>
      {all.map((o) => (
        <li key={o.id} style={{ '--depth': Math.max(0, o.depth - 1) } as CSSProperties}>
          <label>
            <input
              type="checkbox"
              checked={on.has(o.id)}
              // why: an office with no data cannot be chosen, and one that was chosen can still be taken out
              disabled={!!o.why && !on.has(o.id)}
              onChange={() => set(toggle(rec.offices, all, o.id))}
            />
            <span>{o.self ? own : o.name}</span>
          </label>
          <small>{cameWords(rec.of, o, today)}</small>
        </li>
      ))}
    </ul>
  );
}

// «Ένας, με στήλη «Γραφείο»» or «Ένας για κάθε γραφείο»
function OneOrEach({ rec, set }: RecOfficesProps) {
  const x = rec.offices!;
  return (
    <div className="reprec__each">
      <span className="field__label">Ο πίνακας</span>
      <Segmented
        label="Ο πίνακας"
        value={x.each ? 'each' : 'one'}
        onChange={(v) => {
          const { each: _e, ...rest } = x;
          set(v === 'each' ? { ...rest, each: true } : rest);
        }}
        items={[
          { value: 'one', label: 'Ένας, με στήλη «Γραφείο»' },
          { value: 'each', label: 'Ένας για κάθε γραφείο' },
        ]}
      />
    </div>
  );
}

/** The part; nothing for an office with nothing below and a table with no choice. */
export function RecOffices(props: RecOfficesProps) {
  const { rec, answer, set } = props;
  const { org } = useOrg();
  if (!manyOffices(org)) {
    if (!rec.offices) return null;
    return (
      <div className="field reprec__stored">
        <span className="field__label">Από ποια γραφεία</span>
        <p className="note">{storedSay(rec.offices, org)}</p>
        <Button size="sm" variant="outline" onClick={() => set(undefined)}>
          Μόνο το δικό μου γραφείο
        </Button>
      </div>
    );
  }
  const row = tierRow(tierOf(org!.self));
  const own = MY[row.gender] + row.noun;
  const got = answer?.got;
  return (
    <div className="stack">
      <div className="field">
        <span className="field__label">Από ποια γραφεία</span>
        {got && !got.ok ? (
          <p className="note" role="alert">
            {got.error}
          </p>
        ) : got ? (
          <OfficeList {...props} all={got.offices} own={own} />
        ) : (
          <p className="note">Διαβάζονται τα γραφεία…</p>
        )}
      </div>
      {rec.offices && <OneOrEach {...props} />}
    </div>
  );
}
