// «Ποιοι μπαίνουν στις θέσεις» of the service form (PD.1, mockup A19): how many seats are armed and how many unarmed, with
//   «Αυστηρά» or «Χαλαρά» for each kind, the seat boxes, and the weapon of an armed seat.
// Purpose: `MixField` replaces the three option cards of `WeaponField` and the chips of `UnarmedField` in step 3 of
//   «Νέα υπηρεσία» and in the section «Όπλο» of «Άλλαξε»; the rules are pure in model/mix.ts.
// Does NOT: save anything (the dialogs run the command), decide who enters (core/duty/unarmed.ts) or know how a seat is stored.
// Owner layer: renderer/features/duty-blocks. Why: armed + unarmed = the seats, so one change moves the other.
// Covering test: test/pd1-mix-screen.test.ts, test/pd1-mix-model.test.ts.
import { useMemo } from 'react';
import { isUnarmed } from '../../../../core/duty/unarmed';
import { tipProps } from '../../../shared/lib/fieldTips';
import { useStore } from '../../../shared/model';
import { GoLink, Segmented, Select, type ValueEvent } from '../../../shared/ui';
import { cx } from '../../../shared/lib/cx';
import {
  kindHelp,
  mixOf,
  readyMix,
  seatBoxes,
  setArmedCount,
  setKind,
  setUnarmedCount,
  toggleSeat,
  type Ready,
  type Strictness,
} from '../model/mix';
import type { BlockFormState } from '../model/useBlockForm';

const WEAPON_TIP =
  'Δικό του: κάθε άτομο βγάζει το δικό του όπλο στο νούμερό του. Της θέσης: βγαίνει το όπλο του 1ου νούμερου και ' +
  'περνά από χέρι σε χέρι στις αλλαγές· τα όπλα των άλλων μένουν ΕΝΤΟΣ.';

// A function (a fresh element per render) that comes before the first help text on purpose: test/ux-names.test.ts
// reads the source text and wants a GoLink, never plain «Ρυθμίσεις › …».
const siLink = () => (
  <GoLink view="guard" params={{ gopen: 'sistat' }}>
    Ρυθμίσεις › Σ.Ι.
  </GoLink>
);

const READY: [Ready, string][] = [
  ['armed', 'Όλες ένοπλες'],
  ['unarmed', 'Όλες άοπλες'],
  ['strict', 'Αυστηρά άοπλη'],
];

/** How many active soldiers are unarmed today (the same rule as the auto-fill); counted only while the part is open. */
function UnarmedNow() {
  const { state, today } = useStore();
  const n = useMemo(() => state.people.filter((p) => p.active && isUnarmed(state, today, p.id)).length, [state, today]);
  return (
    <span className="mix__now">
      Τώρα: {n} {n === 1 ? 'άοπλος' : 'άοπλοι'} στη δύναμη
    </span>
  );
}

interface RowProps {
  which: 'armed' | 'unarmed';
  n: number;
  total: number;
  kind: Strictness;
  cadre: boolean;
  onCount: (n: number) => void;
  onKind: (v: Strictness) => void;
  weapons: boolean;
}

/** «− n + ένοπλοι» with «Αυστηρά | Χαλαρά» and its help line. */
function MixRow({ which, n, total, kind, cadre, onCount, onKind, weapons }: RowProps) {
  const word = which === 'armed' ? 'ένοπλοι' : 'άοπλοι';
  return (
    <div className="mix__row">
      <span className="mix__count">
        <button type="button" aria-label={'Λιγότεροι ' + word} disabled={n <= 0} onClick={() => onCount(n - 1)}>
          −
        </button>
        <b>{n}</b>
        <button type="button" aria-label={'Περισσότεροι ' + word} disabled={n >= total} onClick={() => onCount(n + 1)}>
          +
        </button>
      </span>
      <b className="mix__word">{word}</b>
      {!cadre && n > 0 && (
        <span className="mix__kind">
          <Segmented<Strictness>
            small
            label={'Αυστηρά ή χαλαρά: ' + word}
            value={kind}
            onChange={onKind}
            items={[
              { value: 'strict', label: 'Αυστηρά' },
              { value: 'loose', label: 'Χαλαρά' },
            ]}
          />
          <span className="field__help">{kindHelp(which, kind, weapons)}</span>
        </span>
      )}
    </div>
  );
}

/** The seat boxes («1ο Ε·αυστ.»), the legend, «Τώρα: N άοπλοι» and the ready buttons. */
function SeatBoxes({
  form,
  keys,
  open,
  cadre,
}: {
  form: BlockFormState;
  keys: string[];
  open: boolean;
  cadre: boolean;
}) {
  const { f, set } = form;
  return (
    <>
      <div className="mix__seats">
        {seatBoxes(f, keys).map((x) => (
          <button
            key={x.k}
            type="button"
            className={cx('mix__seat', x.unarmed && 'mix__seat--u')}
            aria-pressed={x.unarmed}
            onClick={() => set(toggleSeat(f, keys, x.k))}
          >
            {x.label}
            <small>{x.tag}</small>
          </button>
        ))}
      </div>
      <div className="mix__help">
        <span>
          <b>Ε</b> = ένοπλη θέση, <b>Α</b> = άοπλη θέση. Πάτα ένα κουτί για να γίνει άοπλη ή ένοπλη.
        </span>
        {open && <UnarmedNow />}
        <span className="mix__ready">
          Έτοιμα:{' '}
          {READY.filter(([r]) => r !== 'strict' || !cadre).map(([r, label]) => (
            <button
              key={r}
              type="button"
              className="ui-chip ui-chip--sm mix__chip"
              onClick={() => set(readyMix(r, keys))}
            >
              {label}
            </button>
          ))}
        </span>
      </div>
    </>
  );
}

/**
 * The mix of the seats of one service.
 * @param open - the part is open: only then it counts the unarmed of today
 * @param weapons - «Οπλισμός» is open: the weapon of the service shows
 * @decision Michael Q4 (PD.1): «Χαλαρά» on armed seats = armed men first; an unarmed man goes in when no armed man is free, with a warning.
 */
export function MixField(props: { form: BlockFormState; id: string; open: boolean; weapons?: boolean }) {
  const { form, id, open, weapons = true } = props;
  const { f, set, shown } = form;
  const keys = shown.map((p) => p.k);
  const m = mixOf(f, keys);
  const cadre = f.who === 'cadre';
  return (
    <>
      <div className="field mix">
        <span className="field__label" {...tipProps('block.mix')}>
          Ποιοι μπαίνουν στις θέσεις
        </span>
        <MixRow
          which="armed"
          n={m.armed}
          total={m.total}
          kind={m.armedKind}
          cadre={cadre}
          onCount={(n) => set(setArmedCount(f, keys, n))}
          onKind={(v) => set(setKind('armed', v))}
          weapons={weapons}
        />
        <MixRow
          which="unarmed"
          n={m.unarmed}
          total={m.total}
          kind={m.unarmedKind}
          cadre={cadre}
          onCount={(n) => set(setUnarmedCount(f, keys, n))}
          onKind={(v) => set(setKind('unarmed', v))}
          weapons={weapons}
        />
        <SeatBoxes form={form} keys={keys} open={open} cadre={cadre} />
      </div>
      <div className="mix__who">
        {'Ποιοι είναι άοπλοι: Σ.Ι. με «Όχι» στις ένοπλες υπηρεσίες, ΕΑ/ΕΟ εκείνη τη μέρα, ή «Δεν κάνει» σε όλες τις ένοπλες. ' +
          'Το ρυθμίζεις στις '}
        {siLink()}
      </div>
      {weapons && f.armed && (
        <div className="field mix__own">
          <label className="field__label" htmlFor={id + '-w'}>
            Όπλο
          </label>
          <Select
            id={id + '-w'}
            className="ui-input"
            value={f.weapon}
            data-tip={WEAPON_TIP}
            onChange={(e: ValueEvent) => set({ weapon: e.target.value as 'own' | 'post' })}
          >
            <option value="own">Δικό του</option>
            <option value="post">Της θέσης</option>
          </Select>
        </div>
      )}
    </>
  );
}
