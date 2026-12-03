// «Ρυθμίσεις › Υπηρεσίες στελεχών» (Michael, 17/11, a sergeant's proposal).
// Purpose: `CadreDutyCard` sets the groups and services of the cadre duties (name, code, people a day, «ΗΚΑΙ» column,
//   24 hours, officers only, weekdays), and the limits, the rest, the carry and the holiday fairness for everybody.
// Does NOT: keep the form (model/useCadreDuty.ts) or put members in a group (the «Στοιχεία υπηρεσιών» of each member).
// Owner layer: renderer/pages/settings. Why: ported from main (screens/cadreDutySet.ts, #344). The rules of the Brigade are
//   data the user writes, not code.
// Covering test: test/cadre-duty-screens.test.ts.
import type { ReactNode } from 'react';
import { DOW_INI, DOW_ORDER, newDutyId } from '../../../../../shared/cadreDuty';
import type { CadreDutyGroup, CadreService } from '../../../../../shared/domain';
import { HK } from '../../../../../shared/unit';
import { Alert, Badge, Button, Card, GoLink, Segmented, Select, type ValueEvent } from '../../../../shared/ui';
import { useCadreDuty } from '../../model/useCadreDuty';

type DutyModel = ReturnType<typeof useCadreDuty>;
const DOW_FULL = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];
const YES_NO = [
  { value: 'on', label: 'Ναι' },
  { value: 'off', label: 'Όχι' },
];
const newService = (m: DutyModel, hkCol: string): CadreService => ({
  id: newDutyId(m.ids('s'), 's'),
  name: '',
  short: '',
  perDay: 1,
  h24: true,
  hkCol,
});

// one line on purpose: test/ux-names.test.ts reads the source and wants a GoLink, never plain text
const UNIT_LINK = (
  <GoLink view="templates" params={{ tab: 'unit' }}>
    Ρυθμίσεις › Μονάδα και έντυπα
  </GoLink>
);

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
    </div>
  );
}

/** One service of a group. */
function ServiceBox({ v, g, m }: { v: CadreService; g: CadreDutyGroup; m: DutyModel }) {
  const { setS, setG } = m;
  return (
    <div className="cdset__svc">
      <ServiceFields v={v} g={g} m={m} />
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
          data-tip="Οι υπηρεσίες που έχουν ήδη μπει στο πρόγραμμα δεν σβήνονται, αλλά δεν θα φαίνονται"
        >
          Διαγραφή υπηρεσίας
        </Button>
      </div>
    </div>
  );
}

/** One group with its services. */
function GroupBox({ g, m }: { g: CadreDutyGroup; m: DutyModel }) {
  const { f, setF, setG, members } = m;
  return (
    <Card
      title={
        <>
          {g.name || 'Νέα ομάδα'} <Badge tone="ok">{members(g.id)} στελέχη</Badge>
        </>
      }
      actions={
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setF({ ...f, groups: f.groups.filter((x) => x.id !== g.id) })}
          data-tip={members(g.id) ? 'Έχει μέλη: μένουν χωρίς ομάδα' : undefined}
        >
          Διαγραφή ομάδας
        </Button>
      }
    >
      <div className="field">
        <label className="field__label" htmlFor={'g-n-' + g.id}>
          Όνομα ομάδας
        </label>
        <input
          id={'g-n-' + g.id}
          className="ui-input"
          style={{ maxWidth: '320px' }}
          placeholder="π.χ. ΑΥΔΜ, Πύλη, Φυλάκιο ποταμού"
          value={g.name}
          onChange={(e) => setG(g.id, { name: e.target.value })}
        />
      </div>
      {g.services.map((v) => (
        <ServiceBox key={v.id} v={v} g={g} m={m} />
      ))}
      <div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setG(g.id, { services: [...g.services, newService(m, '')] })}
        >
          + Υπηρεσία
        </Button>
      </div>
    </Card>
  );
}

/** One line of the limits card: a title, its help, and the control at the right. */
function PrefLine({ title, help, children }: { title: string; help: string; children: ReactNode }) {
  return (
    <div className="pref">
      <div>
        <b>{title}</b>
        <small>{help}</small>
      </div>
      {children}
    </div>
  );
}

/** Base and extra boxes of one category. */
function LimitBoxes({
  name,
  base,
  extra,
  onBase,
  onExtra,
}: {
  name: string;
  base: string;
  extra: string;
  onBase: (v: string) => void;
  onExtra: (v: string) => void;
}) {
  return (
    <span className="duty__row">
      <input
        className="ui-input"
        aria-label={name + ': βασικό όριο'}
        type="number"
        min="0"
        style={{ maxWidth: '70px' }}
        value={base}
        onChange={(e) => onBase(e.target.value)}
      />
      +
      <input
        className="ui-input"
        aria-label={name + ': έξτρα'}
        type="number"
        min="0"
        style={{ maxWidth: '70px' }}
        value={extra}
        onChange={(e) => onExtra(e.target.value)}
      />
    </span>
  );
}

/** The limits and the rules for everybody. */
function LimitsCard({ m }: { m: DutyModel }) {
  const { f, setF, dirty, bad, save } = m;
  const why = bad ? 'Έλεγξε τα πεδία' : 'Καμία αλλαγή';
  return (
    <Card
      title="Όρια και κανόνες για όλους"
      actions={
        <Button size="sm" disabled={!dirty || bad} why={why} onClick={save}>
          Αποθήκευση
        </Button>
      }
    >
      <PrefLine
        title="Αξιωματικοί, τον μήνα"
        help="Βασικό όριο + έξτρα όταν δεν φτάνουν. Αξιωματικοί είναι οι γραμμές «αξιωματικών» της ΗΚΑΙ."
      >
        <LimitBoxes
          name="Αξιωματικοί"
          base={f.offBase}
          extra={f.offExtra}
          onBase={(v) => setF({ ...f, offBase: v })}
          onExtra={(v) => setF({ ...f, offExtra: v })}
        />
      </PrefLine>
      <PrefLine
        title="Υπαξιωματικοί, τον μήνα"
        help="Όλοι οι άλλοι. Οι ΕΠΟΠ/ΟΒΑ κρατούν το δικό τους όριο από τα «Στοιχεία». Δικό του όριο ανά άτομο: «Στοιχεία υπηρεσιών»."
      >
        <LimitBoxes
          name="Υπαξιωματικοί"
          base={f.ncoBase}
          extra={f.ncoExtra}
          onBase={(v) => setF({ ...f, ncoBase: v })}
          onExtra={(v) => setF({ ...f, ncoExtra: v })}
        />
      </PrefLine>
      <PrefLine
        title="Ανάπαυση μετά από 24ωρη"
        help="Πόσες μέρες δεν μπαίνει σε άλλη υπηρεσία πριν και μετά. 0 = καμία."
      >
        <input
          className="ui-input"
          aria-label="Μέρες ανάπαυσης"
          type="number"
          min="0"
          style={{ maxWidth: '80px' }}
          value={f.rest}
          onChange={(e) => setF({ ...f, rest: e.target.value })}
        />
      </PrefLine>
      <PrefLine
        title="Ό,τι έκανε πάνω ή κάτω από το όριο περνά στον επόμενο μήνα"
        help="4 από 3 → τον άλλο μήνα 2· 2 από 3 → τον άλλο μήνα 4. Μόνο από τον προηγούμενο μήνα."
      >
        <Segmented
          small={true}
          value={f.carry ? 'on' : 'off'}
          onChange={(v: string) => setF({ ...f, carry: v === 'on' })}
          items={YES_NO}
        />
      </PrefLine>
      <PrefLine
        title="Δίκαιες ΣΚ και αργίες ανάμεσά τους"
        help="Η αυτόματη συμπλήρωση του μήνα (επόμενη φάση) θα μοιράζει δίκαια Σάββατα, Κυριακές και αργίες."
      >
        <Segmented
          small={true}
          value={f.fairHol ? 'on' : 'off'}
          onChange={(v: string) => setF({ ...f, fairHol: v === 'on' })}
          items={YES_NO}
        />
      </PrefLine>
      {bad && (
        <Alert tone="warn">
          <span>
            Κάθε ομάδα και υπηρεσία θέλει όνομα (και κωδικό για την υπηρεσία), και τα όρια αριθμό 0 ή περισσότερο.
          </span>
        </Alert>
      )}
      <p className="note" style={{ marginBottom: 0 }}>
        Οι ημέρες άδειας τον χρόνο (Κανονική, ΑΜΔ) αλλάζουν στις {UNIT_LINK}.
      </p>
    </Card>
  );
}

/** The page of the settings. */
export function CadreDutyCard() {
  const m = useCadreDuty();
  const { f, setF, dirty, bad, ids, save } = m;
  const blank: CadreDutyGroup = { id: newDutyId(ids('g'), 'g'), name: '', services: [newService(m, 'yp')] };
  return (
    <div className="stack" data-cadre-duty-set="">
      <p className="note" style={{ margin: 0 }}>
        Ομάδες υπηρεσιών και υπηρεσίες των στελεχών, όρια και περιορισμοί. Δεν αγγίζει τις υπηρεσίες των στρατιωτών. Τα
        στελέχη μπαίνουν σε ομάδα ένα-ένα, από τα «Στοιχεία υπηρεσιών» στην καρτέλα τους.
      </p>
      {f.groups.map((g) => (
        <GroupBox key={g.id} g={g} m={m} />
      ))}
      <div>
        <Button variant="outline" onClick={() => setF({ ...f, groups: [...f.groups, blank] })}>
          + Νέα ομάδα…
        </Button>{' '}
        <Button disabled={!dirty || bad} why={bad ? 'Έλεγξε τα πεδία' : 'Καμία αλλαγή'} onClick={save}>
          Αποθήκευση
        </Button>
      </div>
      <LimitsCard m={m} />
    </div>
  );
}
