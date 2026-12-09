// The IPC handler of the screen preview of a form: `formPreview`.
//
// Purpose: `registerFormPreviewIpc` answers `formPreview`: the same file the export writes (`produce`), as pages of HTML,
//   without writing anything. A memory per state of the app: while nothing changes (not even the template on the disk)
//   it opens at once, and two equal requests together share one result.
// Does NOT: write a file, open a window or keep anything on the disk.
// Owner layer: main (architecture), `features/reports`. Imports app/*, `ipc/handle`, `features/exports`, `features/print`.
// Why: ported from main (#377, `form:preview` in main.ts). Registered by `registerLayoutPreviewIpc`, right after
//   `layoutPreview`, as on main.
// Covering test: test/ipc-contract.test.ts (channel), test/real-preview.test.ts (the preview itself).
import fs from 'fs';
import type { Fail, FormPv, FormPvReq } from '../../../shared/api';
import type { AppState } from '../../../shared/domain';
import { skipCountOf, unplacedCountOf } from '../../../core/excel-in/cellMapSkip';
import { withAdvice } from '../../../core/excel-in/cellMapAdvice';
import { readMeta } from '../../app/meta';
import { store } from '../../app/state';
import type { FormKind } from '../../../shared/sources';
import { handle } from '../../ipc/handle';
import { printKey } from '../../print';
import { MissingTplError, formOf, formTpl, mapOpenOf, produce, tplStopOf } from '../exports';
import { previewOf } from '../print/formPreview';

const CACHE_MAX = 8;

/** A preview that says some seats of the day are not on the unit's form (P-151) also gets how many, and the way to the map screen. */
function withMapOpen(pv: FormPv, kind: FormPvReq['kind'], s: AppState): FormPv {
  const mapOpen = mapOpenOf(kind, s, pv.warnings);
  const shown = { ...pv, warnings: withAdvice(pv.warnings) };
  return mapOpen ? { ...shown, offPaper: skipCountOf(pv.warnings) + unplacedCountOf(pv.warnings), mapOpen } : shown;
}

/** Registers `formPreview`. */
export function registerFormPreviewIpc() {
  const cache = new Map<string, Promise<FormPv>>();
  let cacheState: unknown = null;
  handle('formPreview', async (_e, q: FormPvReq): Promise<FormPv | Fail> => {
    try {
      const s = store.state;
      if (cacheState !== s) {
        cache.clear();
        cacheState = s;
      }
      let stamp = '';
      if (q.kind !== 'check') {
        // a missing unit file is not an error here: `produce` may use the kept copy (P-224)
        try {
          const st = fs.statSync(formTpl(formOf(q.kind, s) as Exclude<FormKind, 'check'>));
          stamp = st.mtimeMs + ':' + st.size;
        } catch (e) {
          if (!(e instanceof MissingTplError)) throw e;
          stamp = 'missing:' + e.file;
        }
      }
      const prefs = JSON.stringify(readMeta().printPrefs || {});
      const key = JSON.stringify([q.kind, q.date, q.sheet || '', q.sigs || null, q.headId || '', stamp, prefs]);
      let p = cache.get(key);
      if (p) return withMapOpen({ ...(await p), ms: 0 }, q.kind, s);
      if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
      p = produce(q.kind, q.date, s, q.sigs, q.headId).then((out) =>
        previewOf(out, readMeta().printPrefs?.[printKey(out.name)], q.sheet),
      );
      cache.set(key, p);
      try {
        return withMapOpen(await p, q.kind, s);
      } catch (e) {
        cache.delete(key);
        throw e;
      }
    } catch (e) {
      const tplStop = tplStopOf(q.kind, store.state, e);
      return { ok: false, error: e instanceof Error ? e.message : String(e), ...(tplStop ? { tplStop } : {}) };
    }
  });
}
