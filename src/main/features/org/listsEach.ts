// The loop of «Δυναμολόγιο ανά λόχο»: one Δυναμολόγιο for each office below, made from its copy (office levels, L2.4).
//
// Purpose: `rosterEach` takes the ids in order, loads the copy of each, makes the SAME book the office itself makes
//   (`made('lists', …)` on the copy's own settings) and gives the files and the warnings.
// Does NOT: write a file, open a folder or touch Electron: the two steps come in as parameters (`loadState`, `make`).
// Owner layer: main (architecture), `features/org`. Imports core only.
// Why: so the rule «one office fails, the others go on» has a test without Electron or the worker.
// Covering test: test/levels-lists.test.ts.
import { rosterEachName } from '../../../core/org';
import type { ChildOffice } from '../../../core/org';
import type { ISODate } from '../../../core/lib/dates';
import type { AppState } from '../../../core/model/state';

/** The two steps the loop needs. */
export interface EachDeps {
  /** The state of the copy of office `id`; null = no copy. */
  loadState: (id: string) => Promise<AppState | null>;
  /** The Δυναμολόγιο of a state for a day: the bytes and the warnings of the book. */
  make: (state: AppState, date: ISODate) => Promise<{ data: Buffer; warnings: string[] }>;
}

/** The result: the files in the order of `ids` and one warning for each office that failed (or each warning of a book). */
export interface EachResult {
  files: { name: string; data: Buffer }[];
  warnings: string[];
}

/**
 * @param children the offices below (names come from here)
 * @param ids the offices to make, in order; an id that is not a child gives a warning
 * @param date the day of the Δυναμολόγιο
 * Two offices with the same name get « (2)» before the extension: no file overwrites another.
 */
export async function rosterEach(
  children: ChildOffice[],
  ids: string[],
  date: ISODate,
  deps: EachDeps,
): Promise<EachResult> {
  const files: EachResult['files'] = [];
  const warnings: string[] = [];
  const used = new Set<string>();
  for (const id of ids) {
    const office = children.find((c) => c.id === id);
    if (!office) {
      warnings.push('Άγνωστο γραφείο: δεν βγήκε Δυναμολόγιο.');
      continue;
    }
    try {
      const state = await deps.loadState(id);
      if (!state) {
        warnings.push(office.name + ': δεν υπάρχει αντίγραφο, δεν βγήκε Δυναμολόγιο.');
        continue;
      }
      const book = await deps.make(state, date);
      const base = rosterEachName(state.settings, office.name, date);
      let name = base;
      for (let n = 2; used.has(name.toLowerCase()); n++) name = base.replace(/\.xlsx$/, ' (' + n + ').xlsx');
      used.add(name.toLowerCase());
      files.push({ name, data: book.data });
      warnings.push(...book.warnings.map((w) => office.name + ': ' + w));
    } catch (e) {
      warnings.push(office.name + ': δεν βγήκε Δυναμολόγιο (' + (e instanceof Error ? e.message : String(e)) + ').');
    }
  }
  return { files, warnings };
}
