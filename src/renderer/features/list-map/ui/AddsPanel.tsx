// The card «Υπηρεσίες της εφαρμογής που λείπουν από το έντυπο» of the service list of another unit.
//
// Purpose: `AddsPanel` shows the duties of the app (and the states, lists of people) that the unit's file has no block for; the
//   user picks where each goes and which block it copies the look of. `AddCard` is one of them.
// Does NOT: hold the choices (`useListEdits` does) or change the file: the rows are added to the copy that comes out.
// Owner layer: renderer/features/list-map. Imports shared/ui and core only.
// Why: ported from main (#395, src/renderer/screens/listMap.ts).
// Covering test: test/form-edit.test.ts.
import { useState } from 'react';
import type { ListModel, SvcBlockView } from '../../../../core/excel-in/listMap';
import { STATE_TARGETS } from '../../../../core/excel-in/unitLists';
import type { ListAdd } from '../../../../core/model/tplStore';
import { Badge, Button, Select, type ValueEvent } from '../../../shared/ui';
import { addsOf, missingOf, missingStates, type Edits } from '../model/listNow';

interface AddCardProps {
  t: { value: string; label: string; nums: number; per: number };
  blocks: SvcBlockView[];
  onAdd(a: ListAdd): void;
  onSkip(value: string): void;
}

/** One missing duty: where it goes and the block it copies. */
function AddCard({ t, blocks, onAdd, onSkip }: AddCardProps) {
  const first = blocks.find((b) => !b.labelKey.startsWith('st:') && !(b.value || '').startsWith('st:')) ?? blocks[0];
  const [after, setAfter] = useState('');
  const [like, setLike] = useState(first?.labelKey || '');
  return (
    <div className="tm__mini" style={{ display: 'grid', gap: '8px' }}>
      <div>
        <b>{t.label}</b>{' '}
        {t.value.startsWith('st:') ? (
          <Badge tone="info">λίστα ατόμων: γραμμές όσοι είναι σε αυτή την κατάσταση τη μέρα</Badge>
        ) : (
          <Badge tone="info">
            ενεργή · {t.nums} {t.nums === 1 ? 'νούμερο' : 'νούμερα'}
            {t.per > 1 ? ' × ' + t.per + ' άτομα' : ''}
          </Badge>
        )}
      </div>
      <div className="tm__acts" style={{ alignItems: 'center' }}>
        <label className="muted" htmlFor={'af-' + t.value}>
          <small>Να μπει</small>
        </label>
        <Select
          id={'af-' + t.value}
          className="ui-input"
          value={after}
          onChange={(ev: ValueEvent) => setAfter(ev.target.value)}
        >
          <option value="^">Στην αρχή</option>
          {blocks.map((b) => (
            <option key={b.labelKey} value={b.labelKey}>
              Μετά το μπλοκ {b.label}
            </option>
          ))}
          <option value="">Στο τέλος</option>
        </Select>
        <label className="muted" htmlFor={'lk-' + t.value}>
          <small>με τη μορφή του μπλοκ</small>
        </label>
        <Select
          id={'lk-' + t.value}
          className="ui-input"
          value={like}
          onChange={(ev: ValueEvent) => setLike(ev.target.value)}
        >
          {blocks.map((b) => (
            <option key={b.labelKey} value={b.labelKey}>
              {b.label}
            </option>
          ))}
        </Select>
      </div>
      <div className="tm__acts">
        <Button
          size="sm"
          disabled={!like}
          why="Διάλεξε μπλοκ για τη μορφή"
          onClick={() => onAdd({ value: t.value, after, like })}
        >
          Πρόσθεσέ τη
        </Button>
        <Button size="sm" variant="ghost" onClick={() => onSkip(t.value)}>
          Όχι στο έντυπο
        </Button>
      </div>
    </div>
  );
}

/** Props of `AddsPanel`. */
export interface AddsPanelProps {
  model: ListModel;
  e: Edits;
  addSvc(a: ListAdd): void;
  dropAdd(value: string): void;
  skipSvc(value: string): void;
}

/** The card; nothing when there is nothing missing and nothing asked for. */
export function AddsPanel({ model, e, addSvc, dropAdd, skipSvc }: AddsPanelProps) {
  const [pickSt, setPickSt] = useState('');
  const svc = model.svc;
  if (!svc) return null;
  const missing = missingOf(model, e);
  const adds = addsOf(model, e);
  const sts = missingStates(model, e);
  const nameOf = (v: string) =>
    svc.targets.find((t) => t.value === v)?.label || STATE_TARGETS.find((t) => t.value === v)?.label || v;
  const blockOf = (k: string) => svc.blocks.find((b) => b.labelKey === k)?.label || '';
  if (!missing.length && !adds.length && !sts.length) return null;
  return (
    <section className="ui-card">
      <div className="ui-card__head">
        <h2>Υπηρεσίες της εφαρμογής που λείπουν από το έντυπο</h2>
      </div>
      <div className="ui-card__body" style={{ display: 'grid', gap: '10px' }}>
        <p className="tm__help">
          Το αρχείο της μονάδας σου δεν έχει μπλοκ για αυτές. Διάλεξε πού μπαίνουν και ποιο μπλοκ μιμούνται (πλαίσια,
          χρώματα, γράμματα): προστίθενται γραμμές στο έντυπο που βγαίνει, το αρχείο σου δεν αλλάζει ποτέ.
        </p>
        {adds.map((a) => (
          <div key={a.value} className="tm__acts" style={{ alignItems: 'center' }}>
            <Badge tone="ok">Θα μπει</Badge>
            <span>
              <b>{nameOf(a.value)}</b>{' '}
              {a.after === '' ? 'στο τέλος' : a.after === '^' ? 'στην αρχή' : 'μετά το μπλοκ ' + blockOf(a.after)}, με
              τη μορφή του «{blockOf(a.like)}»
            </span>
            <Button size="sm" variant="ghost" onClick={() => dropAdd(a.value)}>
              Βγάλ' την
            </Button>
          </div>
        ))}
        {missing.map((t) => (
          <AddCard key={t.value} t={t} blocks={svc.blocks} onAdd={addSvc} onSkip={skipSvc} />
        ))}
        {sts.length > 0 && (
          <div className="tm__acts" style={{ alignItems: 'center' }}>
            <label className="muted" htmlFor="add-state">
              <small>Λίστα κατάστασης που λείπει από το έντυπο (νοσοκομείο, ΕΥ, αποσπασμένοι…)</small>
            </label>
            <Select
              id="add-state"
              className="ui-input"
              style={{ maxWidth: '320px' }}
              value={pickSt}
              onChange={(ev: ValueEvent) => setPickSt(ev.target.value)}
            >
              <option value="">Διάλεξε κατάσταση…</option>
              {sts.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </div>
        )}
        {pickSt && (
          <AddCard
            key={pickSt}
            t={{ value: pickSt, label: nameOf(pickSt), nums: 0, per: 1 }}
            blocks={svc.blocks}
            onAdd={(a) => {
              addSvc(a);
              setPickSt('');
            }}
            onSkip={() => setPickSt('')}
          />
        )}
      </div>
    </section>
  );
}
