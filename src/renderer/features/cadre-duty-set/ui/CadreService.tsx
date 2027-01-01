// The services of a cadre group in «Ρυθμίσεις › Υπηρεσίες στελεχών»: a row with a sentence, and the form behind «Άλλαξε».
// Purpose: `ServiceRow` (the row and its `<details>`), `ServiceBox` (the old form of a service: name, code, people, ΗΚΑΙ
//   column, 24ωρη, officers only, weekdays, delete), `newService`.
// Does NOT: keep the draft (model/useCadreDuty.ts, passed as `m`) or save (the card has «Αποθήκευση»).
// Owner layer: renderer/features/cadre-duty-set. Why: UX v2 step 4 left-over (plan section 11): each service is a row with a sentence;
//   the fields are the same as before and stay in the page (a closed `<details>`), so nothing is lost. The form moved
//   verbatim from CadreDutyCard.tsx (that file would pass 400 lines).
// Covering test: test/cadre-duty-screens.test.ts, test/ux-cadre-duty-rows.test.ts.
import { useState } from 'react';
import { DOW_INI, DOW_ORDER, newDutyId } from '../../../../shared/cadreDuty';
import type { CadreDutyGroup, CadreService } from '../../../../shared/domain';
import { HK } from '../../../../shared/unit';
import { NeedEditor } from '../../../entities/own-field';
import { Button, Select, type ValueEvent } from '../../../shared/ui';
import { serviceSentence } from '../model/cadreDutyView';
import { nz, type useCadreDuty } from '../model/useCadreDuty';

type DutyModel = ReturnType<typeof useCadreDuty>;
/** Shown only when the delete really hides duties that are already in the schedule (P-030). */
export const HIDDEN_TIP = 'Οι υπηρεσίες που έχουν ήδη μπει στο πρόγραμμα δεν σβήνονται, αλλά δεν θα φαίνονται';
const DOW_FULL = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];

/** A blank service, with the ids in use taken out. */
export const newService = (m: DutyModel, hkCol: string): CadreService => ({
  id: newDutyId(m.ids('s'), 's'),
  name: '',
  short: '',
  perDay: 1,
  h24: true,
  hkCol,
});

/** The buttons of the weekdays the service runs on (all lit = every day). */
function ServiceDays({ v, onChange }: { v: CadreService; onChange: (days: number[] | undefined) => void }) {
  const toggle = (d: number) => {
    const cur = v.days?.length ? v.days : [0, 1, 2, 3, 4, 5, 6];
    const next = cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort();
    onChange(next.length === 7 || !next.length ? undefined : next);
  };
  return (
    <span className="duty__chips">
      {DOW_ORDER.map((d) => (
        <button
          key={d}
          type="button"
          className="ui-chip duty__dow"
          aria-pressed={!v.days?.length || v.days.includes(d)}
          aria-label={DOW_FULL[d]}
          onClick={() => toggle(d)}
        >
          {DOW_INI[d]}
        </button>
      ))}
    </span>
  );
}

/** The own monthly limit of one service (PR 2.18). */
function LimitField({ v, g, m }: { v: CadreService; g: CadreDutyGroup; m: DutyModel }) {
  const { setS } = m;
  return (
    <div className="field">
      <label className="field__label" htmlFor={'sv-l-' + v.id}>
        Όριο τον μήνα για αυτή την υπηρεσία
      </label>
      <input
        id={'sv-l-' + v.id}
        className="ui-input"
        type="number"
        min="0"
        style={{ maxWidth: '80px' }}
        placeholder="όπως η ομάδα"
        value={v.limit ?? ''}
        onChange={(e) => setS(g.id, v.id, { limit: e.target.value === '' ? undefined : nz(e.target.value, 0) })}
      />
      <span className="field__help">
        Π.χ. «Λ/Υ ως 6 τον μήνα». Μετρά μόνο τις υπηρεσίες του στελέχους σε αυτή την υπηρεσία. Αν το αφήσεις κενό,
        ισχύει το όριο των αξιωματικών ή των υπαξιωματικών.
      </span>
    </div>
  );
}

/** The four fields of the top line of a service. */
function ServiceFields({ v, g, m }: { v: CadreService; g: CadreDutyGroup; m: DutyModel }) {
  const { setS, cols } = m;
  return (
    <div className="field-row">
      <div className="field" style={{ flex: 2 }}>
        <label className="field__label" htmlFor={'sv-n-' + v.id}>
          Υπηρεσία
        </label>
        <input
          id={'sv-n-' + v.id}
          className="ui-input"
          placeholder="π.χ. Αξ/κός Κεντρικής Πύλης"
          value={v.name}
          onChange={(e) => setS(g.id, v.id, { name: e.target.value })}
        />
      </div>
      <div className="field">
        <label className="field__label" htmlFor={'sv-s-' + v.id}>
          Κωδικός στο κελί
        </label>
        <input
          id={'sv-s-' + v.id}
          className="ui-input"
          style={{ maxWidth: '120px' }}
          maxLength={8}
          placeholder="ΑΥΔΜ"
          value={v.short}
          onChange={(e) => setS(g.id, v.id, { short: e.target.value })}
        />
        <span className="field__help">Τα γράμματα που γράφονται στο κελί του προγράμματος (π.χ. ΑΥΔΜ).</span>
      </div>
      <div className="field">
        <label className="field__label" htmlFor={'sv-p-' + v.id}>
          Άτομα τη μέρα
        </label>
        <input
          id={'sv-p-' + v.id}
          className="ui-input"
          type="number"
          min="1"
          max="9"
          style={{ maxWidth: '80px' }}
          value={v.perDay}
          onChange={(e) => setS(g.id, v.id, { perDay: Math.max(1, Math.floor(Number(e.target.value)) || 1) })}
        />
      </div>
      {m.hkai && (
        <div className="field">
          <label className="field__label" htmlFor={'sv-c-' + v.id}>
            Στήλη {HK()}
          </label>
          <Select
            id={'sv-c-' + v.id}
            className="ui-input"
            value={v.hkCol}
            onChange={(e: ValueEvent) => setS(g.id, v.id, { hkCol: e.target.value })}
          >
            <option value="">Καμία</option>
            {cols.map(([c, l]) => (
              <option key={c} value={c}>
                {l}
              </option>
            ))}
          </Select>
        </div>
      )}
      <LimitField v={v} g={g} m={m} />
    </div>
  );
}

/** One service of a group. */
export function ServiceBox({ v, g, m }: { v: CadreService; g: CadreDutyGroup; m: DutyModel }) {
  const { setS, setG } = m;
  return (
    <div className="cdset__svc">
      <ServiceFields v={v} g={g} m={m} />
      <NeedEditor
        id={'sv-' + v.id}
        who="c"
        list={v.need?.list || []}
        loose={!!v.need?.loose}
        onChange={(x) =>
          setS(g.id, v.id, {
            need: x.list.length ? { list: x.list, ...(x.loose ? { loose: true as const } : {}) } : undefined,
          })
        }
      />
      <div className="duty__row">
        <label className="check">
          <input type="checkbox" checked={v.h24} onChange={(e) => setS(g.id, v.id, { h24: e.target.checked })} />
          <span>24ωρη (μετά ακολουθεί ανάπαυση)</span>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={!!v.offOnly}
            onChange={(e) => setS(g.id, v.id, e.target.checked ? { offOnly: true } : { offOnly: undefined })}
          />
          <span>Μόνο αξιωματικοί</span>
        </label>
        <span className="muted" style={{ fontSize: '12px' }}>
          Γίνεται:
        </span>
        <ServiceDays v={v} onChange={(days) => setS(g.id, v.id, { days })} />
        <span style={{ flex: 1 }} />
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setG(g.id, { services: g.services.filter((x) => x.id !== v.id) })}
          data-tip={m.planned([v.id]) ? HIDDEN_TIP : undefined}
        >
          Διαγραφή υπηρεσίας
        </Button>
      </div>
    </div>
  );
}

/**
 * One service as a row: the name, a sentence («ΑΥΔΜ · 1 άτομο τη μέρα · 24ωρη · κάθε μέρα») and «Άλλαξε», which opens the
 * form under it. A service with no name yet (a new one) starts open.
 */
export function ServiceRow({ v, g, m }: { v: CadreService; g: CadreDutyGroup; m: DutyModel }) {
  const [open, setOpen] = useState(!v.name);
  const hk = m.cols.find(([c]) => c === v.hkCol)?.[1] ?? '';
  return (
    <details className="cdset__row" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="cdset__sum">
        <span className="cdset__txt">
          <b>{v.name || 'Νέα υπηρεσία'}</b>
          <span className="cdset__sentence">
            {serviceSentence(v, m.hkai && hk ? HK() + ': ' + hk : '', m.needText(v))}
          </span>
        </span>
        <span className="ui-btn ui-btn--outline ui-btn--sm cdset__change">{open ? 'Κλείσε' : 'Άλλαξε'}</span>
      </summary>
      <ServiceBox v={v} g={g} m={m} />
    </details>
  );
}
