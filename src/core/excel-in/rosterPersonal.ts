// Warnings for IBAN, ΑΜΚΑ and ΑΦΜ values of a roster file that look wrong.
//
// Purpose: `personalWarnings`: one line per kind, naming the people (up to 5, then «και N ακόμα»).
// Does NOT: reject a row or change a value (the app stores it as written, like the card does).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React); imports core/model and core/people.
// Why: P-162: one IBAN with 26 characters and one ΑΜΚΑ with 9 digits went in with no word in the import window.
// Covering test: test/pr12-import-never-deletes.test.ts.
import type { ImportRow } from '../model/importRow';
import { normPersonal, type PKey } from '../people/personal';

const RULES: { k: PKey; ok: (t: string) => boolean; say: string }[] = [
  { k: 'iban', ok: (t) => t.length === 27, say: 'IBAN που δεν έχει 27 χαρακτήρες' },
  { k: 'amka', ok: (t) => /^\d{11}$/.test(t), say: 'ΑΜΚΑ που δεν έχει 11 ψηφία' },
  { k: 'afm', ok: (t) => /^\d{9}$/.test(t), say: 'ΑΦΜ που δεν έχει 9 ψηφία' },
];

/** Warnings for the rows with a value that is not 27 characters (IBAN), 11 digits (ΑΜΚΑ) or 9 digits (ΑΦΜ). */
export function personalWarnings(rows: ImportRow[]): string[] {
  return RULES.flatMap(({ k, ok, say }) => {
    const bad = rows
      .filter((r) => !r.outRow && r[k] && !ok(normPersonal(k, r[k])))
      .map((r) => r.last + ' ' + r.first + ' (' + normPersonal(k, r[k]).length + ')');
    if (!bad.length) return [];
    const more = bad.length > 5 ? ' και ' + (bad.length - 5) + ' ακόμα' : '';
    return [bad.length + ' γραμμές με ' + say + ': ' + bad.slice(0, 5).join(', ') + more + '.'];
  });
}
