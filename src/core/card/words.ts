// The words that name private rows: in the line under the window and in the history of the app.
//
// Purpose: `privateNames` = the names of the private rows that go on the paper (only rows with something to write).
// Does NOT: hold any value of a person, only the names of the rows.
// Owner layer: core/card (pure). Why: the window («Μπαίνουν και: …») and the audit line of main must say the same words.
// Covering test: test/card-export-model.test.ts.
import type { CardMenu } from './types';

/** «Ομάδα αίματος» → «ομάδα αίματος»; «ΑΜΚΑ», «IBAN» and «E-mail» stay. */
const inLine = (label: string): string =>
  /^\p{Lu}\p{Ll}/u.test(label) ? label[0].toLocaleLowerCase('el') + label.slice(1) : label;

/** The ticked private rows that have something to write, in the order of the paper, as words for a sentence. */
export const privateNames = (menu: CardMenu, ticked: readonly string[]): string[] =>
  menu.sections
    .flatMap((s) => s.private)
    .filter((r) => !r.empty && ticked.includes(r.id))
    .map((r) => inLine(r.label));
