// The name of a second file of the same form on the same day: «ΑΓΓΑΡΕΙΑ 05-01-2027 (2).xlsx».
//
// Purpose: `numbered` (a name with « (n)» before the extension) and `nextFree` (the first such name that is free).
// Does NOT: look at the disk itself (the caller passes `taken`) or write a file.
// Owner layer: main (architecture), `features/reports`.
// Why: a second «Βγάλε» of a form on the same day replaced the first file with no question (P-140, PR 2.25).
// Covering test: test/pr225-print-only.test.ts.

/** `name` with « (n)» before the extension; `n` 1 gives the name back unchanged. */
export function numbered(name: string, n: number): string {
  if (n <= 1) return name;
  const dot = name.search(/\.[A-Za-z0-9]+$/);
  return dot < 0 ? `${name} (${n})` : `${name.slice(0, dot)} (${n})${name.slice(dot)}`;
}

/** The first of `name`, `name (2)`, `name (3)`… that `taken` does not know. */
export function nextFree(name: string, taken: (n: string) => boolean): string {
  for (let n = 1; n < 1000; n++) {
    const c = numbered(name, n);
    if (!taken(c)) return c;
  }
  return numbered(name, 1000);
}
