// The value of a word of a paper text today, for the field «text with values» and the previews that fill words.
// Purpose: `useWordSample(date?)` gives `(word) => value` for day `date` (default today) from the state of the app.
// Does NOT: write a paper (the writers call `fillWords` themselves) or fill a whole text (use `fillWords` for that).
// Owner layer: renderer/shared/model. Why: five places show the same list of values; they must show the same numbers, and
//   the three count words must cost ONE full count (`hkaiCounts`), not three.
// Covering test: test/pc1b-value-text.test.ts.
import { useMemo } from 'react';
import { fillWords, sampleOf } from '../../../core/forms/textWords';
import type { ISODate } from '../../../core/lib/dates';
import { useStore } from './store';

const COUNT_WORDS = ['{strength}', '{present}', '{absent}'];

/** @returns the value of a word for `date` (today when missing); a word with no value gives '' */
export function useWordSample(date?: ISODate): (word: string) => string {
  const { state, today } = useStore();
  const day = date ?? today;
  return useMemo(() => {
    const cache = new Map<string, string>();
    let counts: string[] | null = null;
    return (word: string) => {
      const hit = cache.get(word);
      if (hit !== undefined) return hit;
      if (COUNT_WORDS.includes(word)) {
        // one pass for the three numbers: the full count is made once
        counts ??= fillWords(COUNT_WORDS.join('|'), day, state).split('|');
        const value = counts[COUNT_WORDS.indexOf(word)] ?? '';
        cache.set(word, value);
        return value;
      }
      const value = sampleOf(word, day, state);
      cache.set(word, value);
      return value;
    };
  }, [state, day]);
}
