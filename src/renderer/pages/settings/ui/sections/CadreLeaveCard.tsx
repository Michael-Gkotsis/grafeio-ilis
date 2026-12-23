// «Ρυθμίσεις › Μονάδα και έντυπα › Άδειες και απαλλαγές στελεχών» (Michael, 17/11, a sergeant's proposal).
// Purpose: `CadreLeaveCard` sets the leave kinds of the cadre (name, days a year, the statuses that use them, for all or only
//   for those given), how days count, and the exemptions per duty (extra on a weekend or holiday, and the expiry).
// Does NOT: keep the form (model/useCadreLeave.ts) or compute balances (core/cadre/balance.ts).
// Owner layer: renderer/pages/settings. Why: ported from main (screens/cadreLeave.ts CadreLeaveCard).
// Covering test: test/cadre-leave-screens.test.ts.
import type { ReactNode } from 'react';
import { DEFAULT_LEAVE, newQuotaId } from '../../../../../shared/cadreBalance';
import type { LeaveQuota } from '../../../../../shared/domain';
import { Alert, Button, Card, Segmented, Select, Switch, type ValueEvent } from '../../../../shared/ui';
import { fnShown } from '../../../../shared/lib/functions';
import { useStore } from '../../../../shared/model';
import { useCadreLeave } from '../../model/useCadreLeave';

type LeaveModel = ReturnType<typeof useCadreLeave>;

const COUNT_ITEMS = [
  { value: 'calendar' as const, label: 'Ημερολογιακές' },
  { value: 'working' as const, label: 'Εργάσιμες' },
];
const EXPIRE_ITEMS = [
  { value: 'never' as const, label: 'Μένουν για πάντα' },
  { value: 'year' as const, label: 'Λήγουν στο τέλος της χρονιάς' },
];
const ALL_ITEMS = [
  { value: 'all', label: 'Για όλους' },
  { value: 'some', label: 'Μόνο σε όποιον τη δώσεις' },
];

/** One leave kind: name, days, the statuses that use it, and who has it. */
function QuotaBox({ q, m }: { q: LeaveQuota; m: LeaveModel }) {
  const { f, setF, setQ, kinds, kname, used } = m;
  return (
    <div className="lvset__q">
      <div className="field-row">
        <div className="field" style={{ flex: 2 }}>
          <label className="field__label" htmlFor={'lq-n-' + q.id}>
            Είδος άδειας
          </label>
          <input
            id={'lq-n-' + q.id}
            className="ui-input"
            value={q.name}
            onChange={(e) => setQ(q.id, { name: e.target.value })}
          />
        </div>
        <div className="field">
          <label className="field__label" htmlFor={'lq-d-' + q.id}>
            Μέρες τη χρονιά
          </label>
          <input
            id={'lq-d-' + q.id}
            className="ui-input"
            type="number"
            min="0"
            style={{ maxWidth: '110px' }}
            value={q.perYear}
            onChange={(e) => setQ(q.id, { perYear: Math.max(0, Number(e.target.value) || 0) })}
          />
        </div>
      </div>
      <div className="field">
        <span className="field__label">Την καταναλώνουν οι καταστάσεις</span>
        <div className="lvset__kinds">
          {q.kinds.length ? (
            q.kinds.map((k) => (
              <button
                key={k}
                type="button"
                className="ui-chip"
                aria-pressed="true"
                data-tip="Αφαίρεση"
                onClick={() => setQ(q.id, { kinds: q.kinds.filter((x) => x !== k) })}
              >
                {kname(k)} ×
              </button>
            ))
          ) : (
            <span className="muted">Καμία: δεν μετρά ποτέ ως πήρε.</span>
          )}
          <Select
            className="ui-select"
            aria-label="Πρόσθεσε κατάσταση"
            value=""
            onChange={(e: ValueEvent) => e.target.value && setQ(q.id, { kinds: [...q.kinds, e.target.value] })}
          >
            <option value="">+ κατάσταση…</option>
            {kinds
              .filter((k) => !q.kinds.includes(k[0]))
              .map((k) => (
                <option key={k[0]} value={k[0]}>
                  {k[1]}
                </option>
              ))}
          </Select>
        </div>
      </div>
      <div className="lvset__row">
        <Segmented
          small={true}
          value={q.all ? 'all' : 'some'}
          onChange={(v: string) => setQ(q.id, { all: v === 'all' })}
          items={ALL_ITEMS}
        />
        <Button
          size="sm"
          variant="ghost"
          data-tip={used(q.id) ? 'Έχει δοθεί σε στελέχη· οι εγγραφές μένουν αλλά δεν φαίνονται' : undefined}
          onClick={() => setF({ ...f, quotas: f.quotas.filter((x) => x.id !== q.id) })}
        >
          Σβήσε
        </Button>
      </div>
    </div>
  );
}

/** The kinds, with «+ Νέο είδος άδειας» and the way back to the 30 and 10 days. */
function Quotas({ m }: { m: LeaveModel }) {
  const { f, setF } = m;
  return (
    <div className="lvset">
      {f.quotas.map((q) => (
        <QuotaBox key={q.id} q={q} m={m} />
      ))}
      <div>
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            setF({
              ...f,
              quotas: [...f.quotas, { id: newQuotaId(f.quotas), name: '', perYear: 0, kinds: [], all: false }],
            })
          }
        >
          + Νέο είδος άδειας
        </Button>
        {JSON.stringify(f.quotas) !== JSON.stringify(DEFAULT_LEAVE.quotas) && (
          <>
            {' '}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setF({ ...f, quotas: DEFAULT_LEAVE.quotas.map((q) => ({ ...q, kinds: [...q.kinds] })) })}
            >
              Πίσω στις 30 και 10
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

/** One line of the card: a title, its help, and the control at the right. */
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

/** The card. */
export function CadreLeaveCard() {
  const m = useCadreLeave();
  const { state } = useStore();
  const { f, setF, dirty, bad, save } = m;
  if (!fnShown(state.settings, 'cadre')) return null;
  return (
    <Card
      title="Άδειες και απαλλαγές στελεχών"
      actions={
        <Button size="sm" disabled={!dirty || bad} why={bad ? 'Έλεγξε τα πεδία' : 'Καμία αλλαγή'} onClick={save}>
          Αποθήκευση
        </Button>
      }
    >
      <p className="note" style={{ marginTop: 0 }}>
        Πόσες μέρες άδειας δικαιούται τη χρονιά κάθε στέλεχος. Φαίνονται στην καρτέλα του («Άδειες και απαλλαγές») και
        στη λίστα. Όταν περάσεις περισσότερες, η εφαρμογή προειδοποιεί (⚠) αλλά δεν σταματά.
      </p>
      <Quotas m={m} />
      <PrefLine
        title="Πώς μετρούν οι μέρες"
        help="Ημερολογιακές: μετρά κάθε μέρα της κατάστασης. Εργάσιμες: δεν μετρούν ΣΚ και αργίες."
      >
        <Segmented small={true} value={f.count} onChange={(v) => setF({ ...f, count: v })} items={COUNT_ITEMS} />
      </PrefLine>
      <PrefLine
        title="Απαλλαγές ανά υπηρεσία"
        help="Πόσες απαλλαγές κερδίζει το στέλεχος για κάθε υπηρεσία που κάνει (μόνο όσες βάζεις με το χέρι στις Υπηρεσίες)."
      >
        <input
          className="ui-input"
          aria-label="Απαλλαγές ανά υπηρεσία"
          type="text"
          inputMode="decimal"
          style={{ maxWidth: '80px' }}
          value={f.apalPerDuty}
          onChange={(e) => setF({ ...f, apalPerDuty: e.target.value })}
        />
      </PrefLine>
      <PrefLine
        title="Έξτρα σε ΣΚ και αργία"
        help="Επιπλέον απαλλαγές όταν η υπηρεσία πέφτει Σάββατο, Κυριακή ή αργία. 0 = καμία."
      >
        <input
          className="ui-input"
          aria-label="Έξτρα απαλλαγές σε ΣΚ και αργία"
          type="text"
          inputMode="decimal"
          style={{ maxWidth: '80px' }}
          value={f.apalHolExtra}
          onChange={(e) => setF({ ...f, apalHolExtra: e.target.value })}
        />
      </PrefLine>
      <PrefLine
        title="Λήξη απαλλαγών"
        help="Μένουν για πάντα, ή όσες δεν πήρε ως το τέλος της χρονιάς σβήνουν την 1/1."
      >
        <Segmented
          small={true}
          value={f.apalExpire}
          onChange={(v) => setF({ ...f, apalExpire: v })}
          items={EXPIRE_ITEMS}
        />
      </PrefLine>
      <PrefLine
        title="Τελευταία μέρα"
        help="Στην καρτέλα του στελέχους και στις «Λήξεις», με βάση την ημέρα της υπηρεσίας."
      >
        <Switch checked={f.apalDue} onChange={(on) => setF({ ...f, apalDue: on })} label="Δείχνε ως πότε να πάρει">
          Δείχνε ως πότε να πάρει κάθε απαλλαγή
        </Switch>
      </PrefLine>
      {bad && (
        <Alert tone="warn">
          <span>Κάθε είδος θέλει όνομα και αριθμό ημερών, και οι απαλλαγές αριθμό (0 ή περισσότερο).</span>
        </Alert>
      )}
    </Card>
  );
}
