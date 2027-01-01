// «Ρυθμίσεις › Υπηρεσίες στελεχών» (Michael, 17/11, a sergeant's proposal).
// Purpose: `CadreDutyCard` sets the groups and services of the cadre duties (name, code, people a day, «ΗΚΑΙ» column,
//   24 hours, officers only, weekdays), and the limits, the rest, the carry and the holiday fairness for everybody.
// Does NOT: keep the form (model/useCadreDuty.ts) or put members in a group (the «Στοιχεία υπηρεσιών» of each member).
// Owner layer: renderer/features/cadre-duty-set. Why: ported from main (screens/cadreDutySet.ts, #344). The rules of the Brigade are
//   data the user writes, not code.
// Covering test: test/cadre-duty-screens.test.ts.
import { useState, type ReactNode } from 'react';
import { dutyCfgOf, newDutyId } from '../../../../shared/cadreDuty';
import type { CadreDutyGroup } from '../../../../shared/domain';
import { Alert, Badge, Button, Card, GoLink, Segmented } from '../../../shared/ui';
import { useStore } from '../../../shared/model';
import { useCadreDuty } from '../model/useCadreDuty';
import { HIDDEN_TIP, newService, ServiceRow } from './CadreService';
import { GroupMembers } from './GroupMembers';

type DutyModel = ReturnType<typeof useCadreDuty>;
const YES_NO = [
  { value: 'on', label: 'Ναι' },
  { value: 'off', label: 'Όχι' },
];
// one line on purpose: test/ux-names.test.ts reads the source and wants a GoLink, never plain text
const UNIT_LINK = (
  <GoLink view="templates" params={{ tab: 'unit' }}>
    Ρυθμίσεις › Μονάδα και έντυπα
  </GoLink>
);

/** One group with its services. */
function GroupBox({ g, m }: { g: CadreDutyGroup; m: DutyModel }) {
  const { f, setF, setG, members } = m;
  const { state } = useStore();
  const [pick, setPick] = useState(false);
  // the list writes members to a group that exists in the saved settings
  const saved = dutyCfgOf(state.settings).groups.some((x) => x.id === g.id);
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
          data-tip={
            [
              members(g.id) ? 'Έχει μέλη: μένουν χωρίς ομάδα' : '',
              m.planned(g.services.map((v) => v.id)) ? HIDDEN_TIP : '',
            ]
              .filter(Boolean)
              .join('\n') || undefined
          }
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
      <div>
        <Button
          size="sm"
          variant="outline"
          disabled={!saved}
          why="Πρώτα πάτα «Αποθήκευση» για να υπάρχει η ομάδα"
          onClick={() => setPick(true)}
        >
          Ποιοι είναι στην ομάδα…
        </Button>
      </div>
      {pick && <GroupMembers gid={g.id} name={g.name} onClose={() => setPick(false)} />}
      {g.services.map((v) => (
        <ServiceRow key={v.id} v={v} g={g} m={m} />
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

/** The rest, the carry and the holiday fairness for everybody. */
function RulesLines({ m }: { m: DutyModel }) {
  const { f, setF } = m;
  return (
    <>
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
        help="Η αυτόματη συμπλήρωση του μήνα μοιράζει δίκαια Σάββατα, Κυριακές και αργίες."
      >
        <Segmented
          small={true}
          value={f.fairHol ? 'on' : 'off'}
          onChange={(v: string) => setF({ ...f, fairHol: v === 'on' })}
          items={YES_NO}
        />
      </PrefLine>
    </>
  );
}

/** The limits and the rules for everybody. */
function LimitsCard({ m }: { m: DutyModel }) {
  const { f, setF, dirty, bad, wrong, needBad, save } = m;
  const why = bad ? needBad || 'Έλεγξε τα πεδία' : 'Καμία αλλαγή';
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
        help={
          'Βασικό όριο: πόσες υπηρεσίες τον μήνα κανονικά. Έξτρα: πόσες ακόμα μπαίνουν μόνο όταν δεν φτάνουν οι άλλοι.' +
          (m.hkai ? ' Αξιωματικοί είναι οι γραμμές «αξιωματικών» της ΗΚΑΙ.' : '')
        }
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
        help="Όλοι οι άλλοι (βασικό όριο + έξτρα, όπως παραπάνω). Οι ΕΠΟΠ/ΟΒΑ κρατούν το δικό τους όριο από το «Άλλαξε». Δικό του όριο ανά άτομο: «Στοιχεία υπηρεσιών»."
      >
        <LimitBoxes
          name="Υπαξιωματικοί"
          base={f.ncoBase}
          extra={f.ncoExtra}
          onBase={(v) => setF({ ...f, ncoBase: v })}
          onExtra={(v) => setF({ ...f, ncoExtra: v })}
        />
      </PrefLine>
      <RulesLines m={m} />
      {needBad && (
        <Alert tone="warn">
          <span>{needBad}</span>
        </Alert>
      )}
      {wrong && (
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
  const { f, setF, dirty, bad, needBad, ids, save } = m;
  const blank: CadreDutyGroup = { id: newDutyId(ids('g'), 'g'), name: '', services: [newService(m, 'yp')] };
  return (
    <div className="stack" data-cadre-duty-set="">
      <p className="note" style={{ margin: 0 }}>
        Ομάδες υπηρεσιών και υπηρεσίες των στελεχών, όρια και περιορισμοί.
        {m.soldiers ? ' Δεν αγγίζει τις υπηρεσίες των στρατιωτών.' : ''} Τα στελέχη μπαίνουν σε ομάδα από το μέρος
        «Ομάδες» (σύρσιμο), με «Ποιοι είναι στην ομάδα…» (τικ σε μια λίστα) ή από τα «Στοιχεία υπηρεσιών» στην καρτέλα
        τους.
      </p>
      {f.groups.map((g) => (
        <GroupBox key={g.id} g={g} m={m} />
      ))}
      <div>
        <Button variant="outline" onClick={() => setF({ ...f, groups: [...f.groups, blank] })}>
          + Νέα ομάδα…
        </Button>{' '}
        <Button disabled={!dirty || bad} why={bad ? needBad || 'Έλεγξε τα πεδία' : 'Καμία αλλαγή'} onClick={save}>
          Αποθήκευση
        </Button>
      </div>
      <LimitsCard m={m} />
    </div>
  );
}
