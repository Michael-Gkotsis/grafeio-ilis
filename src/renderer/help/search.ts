// The search of the help: the clerk writes a question, the jobs that answer it come first.
// Purpose: `searchTasks(question, jobs)` and `plainText` (lower case, no accents, one sigma, one word for ΗΚΑΙ).
// Does NOT: search the reference topics (pages/guide/model/view.ts `searchGuide` does) or hide closed jobs (view.ts).
// Owner layer: renderer, next to guideText.ts. Why: @decision Michael approved the mockup of «Βοήθεια»: stop words are
//   left out, words lose their ending, a rare word counts more and a word matches only at the start of a word.
// Covering test: test/help-search.test.ts.
import type { HelpTask } from './types';

const STOP = new Set('πωσ να το τα τη την τον ενα εναν μια σε στο στη στον και θελω'.split(' '));

/** Weight of a match in the title, in the extra words and in the steps. */
const IN_TITLE = 6;
const IN_KEYS = 4;
const IN_BODY = 1;

/** A word that matches only without its ending counts less («χάρτης» also finds «χαρτιά», but after «Χάρτης…»). */
const STEM_ONLY = 0.6;

/** Lower case, no accents, «σ» for «ς», and «ηκαι» for the other names of the report. */
export const plainText = (s: string): string =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ς/g, 'σ')
    .replace(/ηκα[λπ]/g, 'ηκαι');

/** The words that count, as typed. */
const wholeWords = (question: string): string[] =>
  plainText(question)
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w));

/** The words that count, without their ending («άδεια» → «αδει»). */
export const searchWords = (question: string): string[] =>
  wholeWords(question).map((w) => (w.length > 5 ? w.slice(0, -2) : w.length > 3 ? w.slice(0, -1) : w));

/** The word starts a word of the text (`word` holds only letters and digits). */
const starts = (text: string, word: string): boolean => (' ' + text).search('[\\s«(,/]' + word) >= 0;

/**
 * @param question - what the clerk typed
 * @param jobs - the jobs to look in
 * @returns the jobs that hold at least half of the words, best first; empty when no word counts
 */
export function searchTasks(question: string, jobs: readonly HelpTask[]): HelpTask[] {
  const words = searchWords(question);
  const whole = wholeWords(question);
  if (!words.length) return [];
  const index = jobs.map((task) => ({
    task,
    title: plainText(task.title),
    keys: plainText(task.keys ?? ''),
    body: plainText(task.body),
  }));
  const weight = new Map(
    words.map((w) => [w, index.length / (1 + index.filter((r) => starts(r.title, w) || starts(r.keys, w)).length)]),
  );
  return index
    .flatMap((r) => {
      const points = words.map((w, i): number =>
        Math.max(
          ...[[r.title, IN_TITLE] as const, [r.keys, IN_KEYS] as const, [r.body, IN_BODY] as const].map(
            ([text, value]) => (starts(text, whole[i]) ? value : starts(text, w) ? value * STEM_ONLY : 0),
          ),
        ),
      );
      const found = points.filter(Boolean).length;
      if (!found || found * 2 < words.length) return [];
      const score = points.reduce((sum, p, i) => sum + p * (weight.get(words[i]) ?? 0), 0);
      return [{ task: r.task, score }];
    })
    .sort((a, b) => b.score - a.score)
    .map((r) => r.task);
}
