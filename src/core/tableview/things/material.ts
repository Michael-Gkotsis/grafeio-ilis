// The records of «Υλικό»: one material item of the register.
//
// Purpose: `MATERIAL` = columns and records.
// Does NOT: show weapons or vehicles, or change the register.
// Owner layer: core/tableview/things (pure).
// Why: the items are those of the tab «Υλικό» of «Οπλισμός»; an item whose category was deleted is a weapon there, so
//   it is not here.
// Covering test: test/tableview-things-register.test.ts.
import { assetCfgOf, registry } from '../../assets/assets';
import { personMap } from '../../duty/indexes';
import type { AppState } from '../../model/state';
import { assetCols, assetRec, extraCols, type AssetRec } from './assetCols';
import { source } from './make';
import { soldierOwnCols } from './ownCols';
import type { ThingCol, ThingCtx } from './types';

function items({ s, ref }: ThingCtx): AssetRec[] {
  const at = { pm: personMap(s.people), cfg: assetCfgOf(s.settings, s), ref };
  return registry(s)
    .filter((r) => r.cat?.kind === 'material' && !r.a.gone)
    .map((r) => ({
      key: r.key,
      label: [r.a.type, r.a.no].filter(Boolean).join(' ') || '—',
      ...assetRec(s, r, at),
    }));
}

const cols = (s: AppState): ThingCol<AssetRec>[] => [
  ...assetCols<AssetRec>('material', s, [
    'cat',
    'type',
    'no',
    'qty',
    'holder',
    'holderKind',
    'rank',
    'room',
    'place',
    'rack',
    'wpos',
    'state',
    'why',
    'war',
    'lastMaint',
    'nextMaint',
    'left',
    'overdue',
    'accs',
    'note',
  ]),
  ...extraCols<AssetRec>('material', s),
  ...soldierOwnCols<AssetRec>('material', s),
];

/** «Υλικό». */
export const MATERIAL = source<AssetRec>('material', cols, items);
