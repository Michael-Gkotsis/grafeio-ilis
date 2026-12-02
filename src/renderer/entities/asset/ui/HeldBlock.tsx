// The «Χρεωμένα» rows of a soldier sheet or a cadre sheet.
// Purpose: `HeldBlock` lists the weapons and material the person holds (by category), and the vehicles the person holds
//   or drives, with links to the register («Μητρώο» tab of «Οπλισμός») and to the «Οχήματα» screen.
// Does NOT: change anything or show a row when the person holds nothing.
// Owner layer: renderer/entities/asset. Why: ported from main (screens/assets.ts HeldBlock, #346–#348). Returns two
//   table cells for a `<dl className="kv">`, so it must sit directly inside one.
// Covering test: test/screens-assets.test.ts, test/people.test.ts, test/cadre.test.ts.
import { Fragment, useMemo } from 'react';
import { heldBy, heldGroups, registry, type AssetRow } from '../../../../core/assets/assets';
import { drivenBy } from '../../../../core/assets/vehicles';
import type { AssetHolder } from '../../../../core/model/assets';
import { useNav, useStore } from '../../../shared/model';

/** A vehicle in the list: held, driven, or both (`only` = driven without being held). */
interface HeldVehicle {
  r: AssetRow;
  drv: boolean;
}

const vehicleList = (all: AssetRow[], h: AssetHolder): HeldVehicle[] => {
  const held = heldBy(all, h).filter((r) => r.cat?.kind === 'vehicle');
  const drv = drivenBy(all, h);
  return [
    ...held.map((r) => ({ r, drv: drv.includes(r) })),
    ...drv.filter((r) => !held.includes(r)).map((r) => ({ r, drv: true })),
  ];
};

/** Props of `HeldBlock`: a soldier (`pid`) or a cadre member (`cid`). */
export interface HeldBlockProps {
  pid?: number;
  cid?: string;
}

/** The rows. Empty when the person holds nothing. */
export function HeldBlock({ pid, cid }: HeldBlockProps) {
  const { state } = useStore();
  const nav = useNav();
  const h: AssetHolder = cid ? { k: 'cadre', cid } : { k: 'person', pid: pid! };
  const all = useMemo(() => registry(state), [state.people, state.cadreList, state.assets, state.settings]);
  const groups = useMemo(
    () =>
      heldGroups(
        all.filter((r) => r.cat?.kind !== 'vehicle'),
        h,
      ),
    [all, pid, cid],
  );
  const vehs = useMemo(() => vehicleList(all, h), [all, pid, cid]);
  if (!groups.length && !vehs.length) return null;
  const who = cid ? state.cadreList.find((c) => c.id === cid) : state.people.find((p) => p.id === pid);
  const n = groups.reduce((a, g) => a + g[1].length, 0);
  return (
    <>
      <dt>Χρεωμένα</dt>
      <dd data-held="">
        {groups.map(([name, l]) => (
          <div key={name}>
            <span className="muted">{name}:</span>{' '}
            {l.map((r, i) => (
              <Fragment key={r.key}>
                {i ? ', ' : ''}
                <b>{[r.a.type, r.a.no].filter(Boolean).join(' ')}</b>
                {(r.a.qty || 0) > 1 ? ' ×' + r.a.qty : ''}
              </Fragment>
            ))}
          </div>
        ))}
        {vehs.length > 0 && (
          <div data-held-veh="">
            <span className="muted">Οχήματα:</span>{' '}
            {vehs.map((v, i) => (
              <Fragment key={v.r.key}>
                {i ? ', ' : ''}
                <b>{[v.r.a.type, v.r.a.plate || v.r.a.no].filter(Boolean).join(' ')}</b>
                {v.drv ? (
                  <>
                    {' '}
                    <small className="muted">(οδηγός)</small>
                  </>
                ) : (
                  ''
                )}
              </Fragment>
            ))}
          </div>
        )}
        {n > 0 && (
          <button
            type="button"
            className="linkish"
            onClick={() => nav.go('weapons', { wtab: 'mitroo', aq: who ? who.last : '' })}
            data-tip="Δες τα στο Μητρώο οπλισμού και υλικού"
          >
            Στο Μητρώο ({n})
          </button>
        )}
        {vehs.length > 0 && (
          <>
            {n > 0 ? ' ' : ''}
            <button
              type="button"
              className="linkish"
              onClick={() => nav.go('vehicles', { vsel: vehs[0].r.key })}
              data-tip="Δες τα στην οθόνη Οχήματα"
            >
              Στα Οχήματα ({vehs.length})
            </button>
          </>
        )}
      </dd>
    </>
  );
}
