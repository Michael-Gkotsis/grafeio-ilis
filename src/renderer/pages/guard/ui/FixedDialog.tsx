// The dialog «Μόνιμο άτομο: <service>»: one permanent person per post, placed every day outside the fair order.
// Purpose: `FixedDialog`, saves with `setSettings` (`fixed`, by post key).
// Does NOT: place anybody (the autofill does, with the permanent people first).
// Owner layer: renderer/pages/guard. Why: moved from screens/guardFixed.ts (port of main #393) with the screen (Phase 6);
//   the command and its text are unchanged.
// Covering test: test/fixed-seat.test.ts, test/screens-dialogs.test.ts.
import { useState } from 'react';
import { blocksOf, shortName, type Person, type Post } from '../../../../shared/domain';
import { JOINT_LY } from '../../../../core/model/splitLy';
import { personMap, postsOf } from '../../../../shared/rules';
import { PersonPicker, RkName } from '../../../entities/person';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { useStore } from '../../../shared/model';
import { Button, Dialog, Switch, useToast } from '../../../shared/ui';

/** Props of {@link FixedDialog}: `block` is the id of the service; `ly` = Λ/Υ and Δ/Υ together. */
export interface FixedDialogProps {
  onClose: () => void;
  block: string;
}

type Fixed = Record<string, number | undefined>;

/** The dialog. */
export function FixedDialog({ onClose, block }: FixedDialogProps) {
  const { state, run } = useStore();
  const toast = useToast();
  const pm = personMap(state.people);
  const both = block === JOINT_LY;
  const ps = postsOf(state.settings).filter((x) => (both ? x.kind === 'ly' : x.block === block));
  // the names of the services asked for, as the office writes them
  const title = [...new Set(ps.map((x) => x.block))]
    .map((id) => blocksOf(state.settings).find((b) => b.id === id)?.name)
    .join(' και ');
  const [f, setF] = useState<Fixed>({ ...(state.settings.fixed || {}) });
  // PR 2.19 (Q9): posts whose permanent person does NOT come on a weekend or a holiday (missing = comes, as before)
  const [noWk, setNoWk] = useState<Record<string, true | undefined>>({ ...(state.settings.fixedNoWk || {}) });
  const taken = (k: string, id: number) => Object.entries(f).some(([q, v]) => q !== k && v === id);
  const row = (x: Post) => (
    <div className="field" key={x.k}>
      <label className="field__label" htmlFor={'fx-' + x.k}>
        {x.label}
      </label>
      {f[x.k] && pm.get(f[x.k]!) ? (
        <div className="fixedline">
          <b>
            <RkName p={pm.get(f[x.k]!)!} />
          </b>
          <Button size="sm" variant="ghost" onClick={() => setF({ ...f, [x.k]: undefined })}>
            Κανένας
          </Button>
          <Switch
            checked={!noWk[x.k]}
            label={'Και ΣΚ / αργίες: ' + x.label}
            onChange={(on) => setNoWk({ ...noWk, [x.k]: on ? undefined : true })}
            tip={
              'Αν το κλείσεις, δεν μπαίνει μόνος του Σάββατο, Κυριακή και αργίες' +
              (dutyShows(state.settings).outs ? '· αν βγει έξοδο τότε, δεν υπάρχει προειδοποίηση.' : '.')
            }
          >
            Και ΣΚ / αργίες
          </Switch>
        </div>
      ) : (
        <PersonPicker
          id={'fx-' + x.k}
          value={null}
          onChange={(id: number) => setF({ ...f, [x.k]: id })}
          unavailable={(p: Person) => (!p.active ? 'Εκτός δύναμης' : taken(x.k, p.id) ? 'Ήδη μόνιμος αλλού' : null)}
        />
      )}
    </div>
  );
  const save = async () => {
    const fixed: Record<string, number> = {};
    for (const [k, v] of Object.entries(f)) if (v) fixed[k] = v;
    const fixedNoWk: Record<string, true> = {};
    for (const [k, v] of Object.entries(noWk)) if (v && fixed[k]) fixedNoWk[k] = true;
    const name = (k: string) => postsOf(state.settings).find((x) => x.k === k)?.label || k;
    const txt =
      'μόνιμα άτομα: ' +
      (Object.keys(fixed).length
        ? Object.entries(fixed)
            .map(([k, v]) => name(k) + ' ' + (pm.get(v) ? shortName(pm.get(v)!) : ''))
            .join(', ')
        : 'κανένα');
    if (await run({ t: 'setSettings', settings: { fixed, fixedNoWk: Object.keys(fixedNoWk).length ? fixedNoWk : undefined }, text: txt }, false)) {
      onClose();
      toast({ text: 'Αποθηκεύτηκε: ' + txt + '. Μπαίνουν μόνα τους με την αυτόματη συμπλήρωση.' });
    }
  };
  return (
    <Dialog
      title={'Μόνιμο άτομο: ' + title}
      description="Μπαίνει μόνο του κάθε μέρα στη θέση και δεν μπαίνει στη σειρά για άλλες υπηρεσίες. Αν λείπει, η θέση γεμίζει με τη σειρά. Για μία μέρα, άλλαξέ τον με «Άλλαξε» στη θέση."
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button onClick={save}>Αποθήκευση</Button>
        </>
      }
    >
      {ps.map(row)}
    </Dialog>
  );
}
