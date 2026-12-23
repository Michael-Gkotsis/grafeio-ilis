// Joins the words of the open functions in a sentence.
//
// Purpose: `joinWords` drops the words that are off, so a sentence that names several functions loses only the closed ones.
// Does NOT: know which function is open (functions.ts does).
// Owner layer: renderer/shared/lib (pure). Covering tests: test/closed-*.test.ts.

/** «α, β ή γ»: the words that are on, joined; '' when none is. */
export function joinWords(words: (string | false)[], last: string): string {
  const on = words.filter(Boolean) as string[];
  return on.length > 1 ? on.slice(0, -1).join(', ') + ' ' + last + ' ' + on[on.length - 1] : (on[0] ?? '');
}
