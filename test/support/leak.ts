// What a screen still says about a closed function («Ρυθμίσεις › Λειτουργίες»).
//
// Purpose: `leaksOf(html, state, closed)` lists the names of a closed side and the words of a closed function that are
//   left in rendered HTML (texts, tips and accessible names). Reused by the tests of the later steps.
// Does NOT: render anything.
import type { AppState } from '../../src/shared/domain';

/** A closed function whose words may not appear; `people` and `cadre` also bring their names. */
export type ClosedWord = 'people' | 'cadre' | 'guard' | 'hkai' | 'outs' | 'weapons' | 'records' | 'hd';

const WORDS: Record<ClosedWord, RegExp> = {
  people: /στρατιώτ|στρατιωτ|θάλαμ|ουλαμ|εσσο/i,
  cadre: /στελέχ|στέλεχ|στελεχ|ευεργετικ|αξιωματικ|νέοι βαθμοί/i,
  guard: /υπηρεσί|φρουρ|κενές θέσεις|κενή θέση|σκοπι/i,
  hkai: /ηκαι|ηκαλ|ηκαπ/i,
  outs: /εξοδούχ|έξοδ[οε] |διανυκτ/i,
  weapons: /όπλ[οαω]|οπλισμ/i,
  records: /ιατρικ|ποιν[έήώ]|άδει|αίτησ|κινήσεις/i,
  hd: /ημερήσι[αε]? διαταγ/i,
};

/** The words that hold another function's name in full. */
const OTHER: [ClosedWord, RegExp][] = [
  ['guard', /υπηρεσίες στελεχών|θητεί\S*/gi],
  // the medical status ΕΥ and the chips of the cadre duties are not the «Υπηρεσίες» of the soldiers
  ['guard', /ελεύθερος υπηρεσίας|σε υπηρεσία σήμερα/gi],
  // «Ο/Σ» is the soldier's arm of service (όπλο/σώμα, e.g. ΠΖ), not a weapon of the register
  ['weapons', /όπλο\/σώμα|το όπλο ή το σώμα/gi],
];

/** Texts, `data-tip`, `data-ftip`, `title` and `aria-label` of rendered HTML, one piece per line. */
export function textsOf(html: string): string {
  const attrs = [...html.matchAll(/(?:data-tip|data-ftip|title|aria-label|placeholder)="([^"]*)"/g)].map((m) => m[1]);
  return [html.replace(/<[^>]+>/g, '\n'), ...attrs].join('\n').replace(/\n\s*\n+/g, '\n');
}

const namesOf = (list: { last: string; active: boolean }[]) => list.filter((p) => p.active).map((p) => p.last);

/** Every line that names somebody of a closed side or uses a word of a closed function; empty when clean. */
export function leaksOf(html: string, state: AppState, closed: readonly ClosedWord[]): string[] {
  const people = namesOf(state.people);
  const cadre = namesOf(state.cadreList);
  const names = [
    ...(closed.includes('people') ? people.filter((n) => !cadre.includes(n)) : []),
    ...(closed.includes('cadre') ? cadre.filter((n) => !people.includes(n)) : []),
  ].map((n) => n.toLocaleUpperCase('el'));
  const lines = textsOf(html).split('\n');
  return lines.filter(
    (line) =>
      closed.some((c) => {
        const clean = OTHER.reduce((s, [of, re]) => (of === c ? s.replace(re, '') : s), line);
        return WORDS[c].test(clean);
      }) || names.some((n) => line.toLocaleUpperCase('el').includes(n)),
  );
}
