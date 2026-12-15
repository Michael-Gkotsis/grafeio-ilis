// The table «Νέα όπλα».
// Purpose: `WeaponEntryDialog`: one type for all, then a line per soldier with a number, a rack and a seat; «Αποθήκευση»
//   writes all the lines in one command. `NewWeaponButton` opens it for one soldier (the soldier card).
// Does NOT: hold state (model/useWeaponEntry.ts) or check the numbers (core/weapons/weaponEntry.ts).
// Owner layer: renderer/features/weapon-entry. Why: P-050 / P-253 b: number, type and rack in one window, many at once.
// Covering test: test/pr222-weapons.test.ts.
import { useState, type ChangeEvent } from 'react';
import { Alert, Button, Dialog, Select } from '../../../shared/ui';
import { Writable } from '../../../shared/model';
import { fullName } from '../../../../shared/domain';
import { useWeaponEntry, type WeaponEntry, type WeaponEntryProps } from '../model/useWeaponEntry';

/** The lines: a soldier and three inputs (number, rack, seat). */
function EntryTable({ w }: { w: WeaponEntry }) {
  return (
    <div className="wentry__scroll">
      <table className="wentry">
        <thead>
          <tr>
            <th className="wentry__head">Στρατιώτης</th>
            <th className="wentry__head">Αριθμός όπλου</th>
            <th className="wentry__head">Οπλοβαστός</th>
            <th className="wentry__head">Θέση</th>
          </tr>
        </thead>
        <tbody>
          {w.shown.map((p, i) => (
            <tr key={p.id}>
              <td className="wentry__cell">{fullName(p)}</td>
              {(['no', 'rack', 'wpos'] as const).map((k) => (
                <td key={k} className="wentry__cell">
                  <input
                    className="ui-input"
                    aria-label={fullName(p) + ' · ' + { no: 'αριθμός όπλου', rack: 'οπλοβαστός', wpos: 'θέση' }[k]}
                    value={w.vals[p.id]?.[k] || ''}
                    data-autofocus={i === 0 && k === 'no' ? '' : undefined}
                    spellCheck="false"
                    autoComplete="off"
                    onChange={(e: ChangeEvent<HTMLInputElement>) => w.set(p.id, k, e.target.value)}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The window. `pids` = the soldiers shown (the card passes one); with none, everybody who has no number. */
export function WeaponEntryDialog(props: WeaponEntryProps) {
  const { onClose } = props;
  const w = useWeaponEntry(props);
  const one = !!props.pids?.length;
  const n = w.plan.changes.length;
  return (
    <Dialog
      title="Νέα όπλα"
      description={
        one
          ? 'Γράψε τον αριθμό, τον τύπο και τον οπλοβαστό σε ένα παράθυρο.'
          : 'Γράψε τους αριθμούς για πολλούς στρατιώτες. Ο τύπος μπαίνει σε όλους. Ένα Αναίρεση τα γυρίζει όλα πίσω.'
      }
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!w.ok} why={n ? w.plan.problems[0] : 'Γράψε τουλάχιστον έναν αριθμό'} onClick={w.save}>
            Αποθήκευση{n > 1 ? ' (' + n + ')' : ''}
          </Button>
        </>
      }
    >
      <div className="field-row">
        <div className="field">
          <label className="field__label" htmlFor="we-t">
            Τύπος για όλους
          </label>
          <Select id="we-t" className="ui-select" value={w.type} onChange={(e) => w.setType(e.target.value)}>
            <option value="">— (χωρίς τύπο)</option>
            {w.types.map((t: string) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </div>
        {!one && (
          <div className="field">
            <label className="field__label" htmlFor="we-q">
              Αναζήτηση
            </label>
            <input
              id="we-q"
              type="search"
              className="ui-input"
              placeholder="Επώνυμο ή ΑΣΜ"
              value={w.q}
              onChange={(e: ChangeEvent<HTMLInputElement>) => w.setQ(e.target.value)}
            />
          </div>
        )}
      </div>
      <EntryTable w={w} />
      {w.more > 0 && !one && <p className="muted">Και άλλοι {w.more}: γράψε επώνυμο στην αναζήτηση.</p>}
      {w.shown.length === 0 && <p className="muted">Όλοι οι στρατιώτες έχουν αριθμό όπλου.</p>}
      {w.plan.problems.map((t: string) => (
        <Alert key={t} tone="warn">
          {t}
        </Alert>
      ))}
    </Dialog>
  );
}

/** «Νέο όπλο…» of the soldier card: opens the table with this soldier only. */
export function NewWeaponButton({ pid }: { pid: number }) {
  const [open, setOpen] = useState(false);
  return (
    <Writable>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Νέο όπλο…
      </Button>
      {open && <WeaponEntryDialog pids={[pid]} onClose={() => setOpen(false)} />}
    </Writable>
  );
}
