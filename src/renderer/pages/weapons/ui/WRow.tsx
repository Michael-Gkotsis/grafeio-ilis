// One row of the «Όπλα ανά άτομο» table.
// Purpose: `WRow`, a `memo` component: the tick, the person, the weapon and the seat (text, or fields when pressed or
//   with «Γράψε στον πίνακα»), the state in words with the remarks, and one button. It redraws only when something of its
//   own or the weapon info (`info`) changes, not on each key of the search.
// Does NOT: save or select anything (the callbacks do) or decide the remarks (model/view.ts `weaponNotes`).
// Owner layer: renderer/pages/weapons. Why: new look, step 1; the `memo` boundary stays.
// Covering test: test/screens-main.test.ts, test/perf.test.ts, test/weapons-look-screen.test.ts.
import { memo, useState, type ChangeEvent, type CSSProperties } from 'react';
import { WeaponState } from '../../../features/weapon-move';
import { rkShort } from '../../../entities/person';
import { cx } from '../../../shared/lib/cx';
import { Button } from '../../../shared/ui';
import { fullName, type Person, type Settings, type Status } from '../../../../shared/domain';
import { rankTxt } from '../../../../shared/ranks';
import { siOf, siShort } from '../../../../shared/si';
import { noSeat, seatTxt, weaponKey, weaponOutOf, type WeaponInfo } from '../../../../shared/weapons';
import type { SaveWeapons } from '../model/useWeaponSave';
import type { WeaponField } from '../model/view';
import { EditCell } from './EditCell';
import { RowNotes } from './RowNotes';
import { TypeSelect } from './TypeSelect';
import { WeaponInput } from './WeaponInput';

/** Props of `WRow`. Every callback is stable (`useCallback` in the hook), so the `memo` can hold. */
export interface WRowProps {
  p: Person;
  i: number;
  /** The absolute-position style of the virtual list (the same object on every render). */
  style: CSSProperties;
  selected: boolean;
  info: WeaponInfo;
  pm: Map<number, Person>;
  types: string[];
  lists: Settings['lists'];
  statuses: Status[];
  date: string;
  reset: number;
  /** «Γράψε στον πίνακα»: every cell is a field. */
  write: boolean;
  onToggle: (id: number, shift?: boolean) => void;
  onExit: (id: number) => void;
  onOpen: (id: number) => void;
  save: SaveWeapons;
  commit: (p: Person, raw: string, f?: WeaponField) => void;
  paste: (i: number, vals: string[], f?: WeaponField) => void;
}

/** The tick box and the number of the row. */
function RowHead({ p, i, selected, onToggle }: Pick<WRowProps, 'p' | 'i' | 'selected' | 'onToggle'>) {
  return (
    <>
      <span>
        <input
          type="checkbox"
          className="ui-check"
          aria-label={'Επιλογή ' + fullName(p)}
          checked={selected}
          onChange={(e: ChangeEvent<HTMLInputElement>) => onToggle(p.id, !!(e.nativeEvent as MouseEvent).shiftKey)}
        />
      </span>
      <span className="wtab__n">{i + 1}</span>
    </>
  );
}

/** Rank, surname and name; ΑΣΜ, room and Σ.Ι. (narrow windows keep the ΑΣΜ and Σ.Ι. in the tip of the name). */
function PersonCells({ p, lists, onOpen }: Pick<WRowProps, 'p' | 'lists' | 'onOpen'>) {
  const si = p.si ? siOf(p, lists).text : '';
  const tip = ['Καρτέλα οπλίτη', p.asm && 'ΑΣΜ ' + p.asm, si].filter(Boolean).join(' · ');
  return (
    <>
      <span className="wtab__who">
        <button type="button" className="linkish" onClick={() => onOpen(p.id)} data-tip={tip}>
          {rankTxt(p)} <b>{p.last}</b> {p.first}
        </button>
      </span>
      <span className="wtab__asm">{p.asm}</span>
      <span>{p.room ?? ''}</span>
      <span className="wtab__si" data-tip={si || undefined}>
        {si ? siShort(si) : ''}
      </span>
    </>
  );
}

/** Type and number, rack and position: text, or fields. */
function GearCells(props: Pick<WRowProps, 'p' | 'i' | 'types' | 'reset' | 'write' | 'save' | 'commit' | 'paste'>) {
  const { p, i, types, reset, write, save, commit, paste } = props;
  const [edit, setEdit] = useState<WeaponField | null>(null);
  const close = () => setEdit(null);
  const type = <TypeSelect p={p} types={types} onPick={(q: Person, t: string) => save([{ pid: q.id, wtype: t }])} />;
  const box = (f: WeaponField, now: boolean) => (
    <WeaponInput key={f} p={p} i={i} f={f} reset={reset} onCommit={commit} onPaste={paste} focusNow={now} onCancel={close} />
  );
  if (write)
    return (
      <>
        <span className="wtab__fields">
          {type}
          {box('weapon', false)}
        </span>
        <span className="wtab__fields">
          {box('rack', false)}
          {box('wpos', false)}
        </span>
      </>
    );
  const name = ' ' + fullName(p);
  const seat = p.rack || p.wpos ? seatTxt(p.rack, p.wpos) : '';
  return (
    <>
      <EditCell
        fields={['weapon']}
        i={i}
        open={edit === 'weapon' ? edit : null}
        onOpen={setEdit}
        onClose={close}
        label={'Όπλο' + name}
        tip="Πάτα για να αλλάξεις τύπο ή αριθμό όπλου"
        show={
          p.weapon || p.wtype ? (
            <>
              {p.wtype} <b>{p.weapon}</b>
            </>
          ) : (
            '—'
          )
        }
      >
        {() => (
          <>
            {type}
            {box('weapon', true)}
          </>
        )}
      </EditCell>
      <EditCell
        fields={['rack', 'wpos']}
        i={i}
        open={edit === 'rack' || edit === 'wpos' ? edit : null}
        onOpen={setEdit}
        onClose={close}
        label={'Θέση' + name}
        tip={noSeat(p) ? 'Έχει οπλοβαστό αλλά όχι θέση: γράψε τη Θέση' : 'Πάτα για να αλλάξεις οπλοβαστό ή θέση'}
        show={seat || '—'}
      >
        {(f) => (
          <>
            {box('rack', f === 'rack')}
            {box('wpos', f === 'wpos')}
          </>
        )}
      </EditCell>
    </>
  );
}

/** «Παρέδωσε» of a man out of the strength who still has a number. */
function handIn(p: Person, save: SaveWeapons) {
  if (p.active || !weaponKey(p.weapon)) return undefined;
  return (
    <Button
      variant="outline"
      size="sm"
      className="wst__btn"
      onClick={() => save([{ pid: p.id, weapon: '' }], { msg: rkShort(p) + ': παρέδωσε το όπλο ' + p.weapon })}
      data-tip={'Παρέδωσε το όπλο ' + p.weapon + ': σβήνεται ο αριθμός'}
    >
      Παρέδωσε
    </Button>
  );
}

/** One row of the table. */
export const WRow = memo(function WRow(props: WRowProps) {
  const { p, style, selected, info, pm, lists, statuses, date, onExit, save } = props;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a div with an ARIA role, the rows are positioned by the virtual list
    // biome-ignore lint/a11y/useFocusableInteractive: a div with role="row"
    <div
      className={cx('wtab__row', selected && 'is-ticked', weaponOutOf(info, p) && 'is-out')}
      style={style}
      role="row"
    >
      <RowHead {...props} />
      <PersonCells {...props} />
      <GearCells {...props} />
      <WeaponState
        p={p}
        info={info}
        pm={pm}
        onExit={onExit}
        action={handIn(p, save)}
        notes={<RowNotes p={p} info={info} lists={lists} pm={pm} statuses={statuses} date={date} />}
      />
    </div>
  );
});
