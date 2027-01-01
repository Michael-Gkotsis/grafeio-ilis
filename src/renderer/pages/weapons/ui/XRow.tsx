// One read-only line of a second weapon of the register, under the line of the person in the «Όπλα ανά άτομο» table.
// Purpose: `XRow`: the same columns as `WRow`, with the data of the second weapon (type, number, seat, state).
// Does NOT: edit or save anything: a second weapon changes in the register (Μητρώο).
// Owner layer: renderer/pages/weapons. Why: ported from main (screens/weapons.ts, #367, 18/11): a person can hold more than one weapon.
// Covering test: test/audit-1811-phase4.test.ts (rows), test/screens-main.test.ts.
import { memo, type CSSProperties } from 'react';
import type { Asset } from '../../../../core/model/assets';
import type { Person } from '../../../../shared/domain';
import { rankTxt } from '../../../../shared/ranks';
import { normPos, normRack, normWeapon, secondText, type WeaponInfo } from '../../../../shared/weapons';

/** Props of `XRow`. */
export interface XRowProps {
  p: Person;
  a: Asset;
  info: WeaponInfo;
  /** The absolute-position style of the virtual list. */
  style: CSSProperties;
  onOpen: (id: number) => void;
}

/** One second weapon, as a line under its holder. */
export const XRow = memo(function XRow({ p, a, info, style, onOpen }: XRowProps) {
  const t = secondText(p, a, info);
  const out = t.startsWith('ΕΚΤΟΣ') || t.startsWith('ΑΠΩΝ');
  const seat = [normRack(a.rack), normPos(a.wpos)].filter(Boolean).join(' ');
  return (
    // biome-ignore lint/a11y/useSemanticElements: a div with an ARIA role, the rows are positioned by the virtual list
    // biome-ignore lint/a11y/useFocusableInteractive: a div with role="row"
    <div className={'wtab__row is-second' + (out ? ' is-out' : '')} style={style} role="row">
      <span />
      <span className="wtab__n" aria-hidden="true">
        ↳
      </span>
      <span className="wtab__who">
        <button type="button" className="linkish" onClick={() => onOpen(p.id)} data-tip="Καρτέλα οπλίτη">
          {rankTxt(p)} {p.last} {p.first}
        </button>
      </span>
      <span className="wtab__asm">{p.asm}</span>
      <span>{p.room ?? ''}</span>
      <span className="wtab__si" />
      <span>
        {a.type || '—'} <b>{normWeapon(a.no)}</b>
      </span>
      <span>{seat || '—'}</span>
      <span className={out ? 'wst is-out' : 'wst'}>
        <span className={out ? 'wst__word' : 'wst__word wst__word--in'}>{t || '—'}</span>
        <span className="wst__note" data-tip="Δεύτερο όπλο του ατόμου, από το Μητρώο: αλλάζει εκεί">
          Δεύτερο όπλο
        </span>
      </span>
      <span />
    </div>
  );
});
