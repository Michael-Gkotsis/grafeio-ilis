// Makes the facts copy of one office below.
//
// Purpose: `makeFacts` opens the copy once (`loadMirror`), counts the window of days and writes the facts file.
// Does NOT: read facts (facts.ts), change the copy, or throw.
// Owner layer: main (architecture), `shared/facts`; run by the worker job `makeFacts`.
// Why: a separate file from facts.ts because mirror.ts imports facts.ts (no import cycle).
// Covering test: test/levels-facts.test.ts.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { daySeries, factsWindow, FACTS_VERSION } from '../../../core/facts';
import type { ISODate } from '../../../shared/dates';
import { writeDurable } from '../../files';
import { loadMirror } from '../db/mirror';
import { copyFile, factsFile, statOf, type Facts } from './facts';

/** Makes (or makes again) the facts of office `id` for the window of `today`; `ms` = the time it took. */
export async function makeFacts(
  dataDir: string,
  wasm: string,
  id: string,
  today: ISODate,
): Promise<{ ok: true; ms: number } | { ok: false; error: string }> {
  try {
    const file = factsFile(dataDir, id);
    if (!file) return { ok: false, error: 'Το όνομα του γραφείου δεν είναι έγκυρο.' };
    const t0 = Date.now();
    // the stat comes first: a package that arrives while we count makes the file stale, never wrong
    const src = statOf(copyFile(dataDir, id));
    const state = src ? await loadMirror(dataDir, wasm, id) : null;
    if (!src || !state) return { ok: false, error: 'Δεν υπάρχει αντίγραφο αυτού του γραφείου.' };
    const w = factsWindow(today);
    const facts: Facts = {
      v: FACTS_VERSION,
      id,
      src,
      made: new Date().toISOString(),
      series: daySeries(state, w.from, w.to),
    };
    fs.mkdirSync(path.dirname(file), { recursive: true });
    writeDurable(file, zlib.gzipSync(JSON.stringify(facts)));
    return { ok: true, ms: Date.now() - t0 };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
