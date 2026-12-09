// The IPC handlers of the registers: weapons and material («ΜΗΤΡΩΟ ΟΠΛΙΣΜΟΥ») and vehicles («ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ»).
//
// Purpose: `registerAssetsIpc` registers `exportAssets` and `exportVehicles`.
// Does NOT: build the sheets (core/assets) or write Excel (main/excelAssets.ts).
// Owner layer: main (architecture), `features/exports`. Imports only app/*, ipc/*, shared/* and its own files.
// Why: ported from main (#346–#348). A NEW file each time; with `print` the print preview opens instead of Excel.
// Covering test: test/ipc-contract.test.ts (channels), test/assets.test.ts, test/vehicles.test.ts.
import { shell } from 'electron';
import { nowHM, today } from '../../../core/lib/dates';
import { assetView, registry, ASSET_FILTER_IDS, type AssetFilter } from '../../../core/assets/assets';
import { LockedError, writeAll } from '../../files';
import { handle } from '../../ipc/handle';
import { outputDir } from '../../app/dirs';
import { serial } from '../../app/serial';
import { store } from '../../app/state';
import { fail } from '../commands';
import type { Sig } from '../../../shared/sigs';
import { made } from './build';
import { printPreview } from './service';

/** Writes the book into the output folder, then opens Excel, or the print preview when `print` is set. */
async function writeBook(build: () => Promise<{ name: string; data: Buffer; warnings: string[] }>, print: boolean | undefined) {
  try {
    const r = await build();
    const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
    const warnings: string[] = [...r.warnings];
    if (print) {
      const p = await printPreview(out, warnings);
      if (!p.ok) warnings.push('Δεν άνοιξε η εκτύπωση: ' + p.error);
    } else shell.openPath(out);
    return { ok: true as const, file: out, warnings };
  } catch (e) {
    return e instanceof LockedError ? { ok: false as const, error: e.message, locked: true } : fail(e);
  }
}

/**
 * What the screen shows, from the (untrusted) request of the renderer: category, filter, search and `kind` (only weapons or
 * only material: the tabs «Μητρώο όπλων» and «Υλικό»). `keys` = only the ticked rows. Without `kind` and `keys`: as before.
 */
function viewOf(view: unknown): { query: { cat?: string; filter: AssetFilter; q: string; kinds?: ['weapon' | 'material'] }; keys: Set<string> | null } {
  const v = (view && typeof view === 'object' ? view : {}) as {
    cat?: unknown;
    filter?: unknown;
    q?: unknown;
    kind?: unknown;
    keys?: unknown;
  };
  return {
    query: {
      cat: typeof v.cat === 'string' && v.cat ? v.cat : undefined,
      filter: ASSET_FILTER_IDS.includes(v.filter as AssetFilter) ? (v.filter as AssetFilter) : 'all',
      q: typeof v.q === 'string' ? v.q : '',
      ...(v.kind === 'weapon' || v.kind === 'material' ? { kinds: [v.kind] as ['weapon' | 'material'] } : {}),
    },
    keys: Array.isArray(v.keys) ? new Set(v.keys.map(String)) : null,
  };
}

/** Registers `exportAssets` and `exportVehicles`. */
export function registerAssetsIpc() {
  // Register of weapons and material: a NEW file with what the screen shows (category, filter, search)
  handle(
    'exportAssets',
    (_e, print?: boolean, view?: Parameters<typeof viewOf>[0], sigs?: Sig[], headId?: string) =>
      writeBook(() => {
        const d = today();
        // `live`: the register shows «ΑΠΩΝ» for a weapon that is with a duty outside the camp right now
        const all = registry(store.state, { day: d, hm: nowHM() });
        const { query, keys } = viewOf(view);
        const shown = assetView(store.state, query, d, all);
        const rows = keys ? shown.filter((r) => keys.has(r.key)) : shown;
        return made('assets', d, store.state, sigs, { rows }, headId);
      }, print),
  );
  // Vehicles: a NEW file «ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ» (a sheet per category, ΚΑΥΣΙΜΑ, ΣΥΝΤΗΡΗΣΕΙΣ)
  handle('exportVehicles', (_e, print?: boolean, sigs?: Sig[], headId?: string) =>
    writeBook(() => made('vehicles', today(), store.state, sigs, undefined, headId), print),
  );
}
