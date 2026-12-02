// One read-only line of a second weapon of the register, under the line of the person in the «Όπλα» table.
// Purpose: `XRow`: the same columns as `WRow`, with the data of the second weapon (type, number, state, rack, seat).
// Does NOT: edit or save anything: a second weapon changes in the register (Μητρώο).
// Owner layer: renderer/pages/weapons. Why: ported from main (screens/weapons.ts, #367, 18/11): a person can hold more than one weapon.
// Covering test: test/audit-1811-phase4.test.ts (rows), test/screens-main.test.ts.
import { memo, type CSSProperties } from 'react';
import { Badge } from '../../../shared/ui';
import type { Asset } from '../../../../core/model/assets';
import type { Person } from '../../../../shared/domain';
import { rankTxt } from '../../../../shared/ranks';
import { normPos, normRack, normWeapon, secondText, type WeaponInfo } from '../../../../shared/weapons';
import { GRID } from '../model/layout';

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
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as before
    // biome-ignore lint/a11y/useFocusableInteractive: frozen DOM, a div with role="row" as before
    <div
      className="ptable__row is-second"
      style={{ ...style, gridTemplateColumns: GRID, cursor: 'default' }}
      role="row"
    >
      <span />
      <span className="num muted" aria-hidden="true">
        ↳
      </span>
      <span className="muted">{rankTxt(p)}</span>
      <span>
        <button type="button" className="linkish" onClick={() => onOpen(p.id)} data-tip="Καρτέλα οπλίτη">
          {p.last}
        </button>
      </span>
      <span className="muted">{p.first}</span>
      <span className="num muted">{p.asm}</span>
      <span className="muted">{p.room ?? ''}</span>
      <span />
      <span>{a.type || '—'}</span>
      <span className="num">
        <b>{normWeapon(a.no)}</b>
      </span>
      <span>
        <Badge tone={out ? 'warn' : 'ok'} data-tip="Από το Μητρώο">
          {t || '—'}
        </Badge>
      </span>
      <span>{normRack(a.rack)}</span>
      <span>{normPos(a.wpos)}</span>
      <span className="badges weapon-notes">
        <Badge tone="info" data-tip="Δεύτερο όπλο του ατόμου, από το Μητρώο: αλλάζει εκεί">
          Δεύτερο όπλο
        </Badge>
      </span>
    </div>
  );
});
