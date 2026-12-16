// The analyses an office above shares with the offices below, as the office below keeps them (L3.9).
//
// Purpose: `sharedOf` (the entries that came from one office), `stampShared` (the entries as this office keeps them: ids
//   `<office>:<id>`, `from`), `sameShared` (deep equal, to skip a command with no change) and the two fixed Greek texts.
// Does NOT: judge desks or decide who sees what (core/analytics/share.ts re-exports this file), run a question or read files.
// Owner layer: core/org (pure). Why a file apart: the command handler needs only this part, and it must not pull more of
//   core/analytics into the first chunk of the renderer (test/analytics-saved.test.ts).
// Covering test: test/levels-share-analyses.test.ts.
import type { SavedAnalysis } from '../analytics/types';

/** The fixed Greek text of a `takeSharedAnalyses` that changes nothing: main treats it as quiet. */
export const NO_NEW_SHARED = 'Δεν άλλαξαν οι αναλύσεις από το γραφείο πάνω από εσένα.';
/** The refusal of a change of an analysis that came from above. */
export const FROM_ABOVE = 'Αυτή η ανάλυση ήρθε από το γραφείο πάνω από εσένα: κάνε αντιγραφή στα δικά σου.';

/** The entries that came from `office` (`from.office`). */
export const sharedOf = (list: readonly SavedAnalysis[], office: string): SavedAnalysis[] =>
  list.filter((a) => a.from?.office === office);

/**
 * The list of an office above as this office keeps it: ids `<office>:<id>` (never clash with own ids), `from` set, no desk, no
 * pin, share 'mine' (it is not sent on).
 */
export const stampShared = (office: string, name: string, list: readonly SavedAnalysis[]): SavedAnalysis[] =>
  list.map((a) => {
    const { pin: _pin, desk: _desk, ...rest } = a;
    return { ...rest, id: office + ':' + a.id, share: 'mine', from: { office, name } };
  });

/** JSON with the keys in order, so two equal objects give the same text whatever the order they were made in. */
export const canon = (v: unknown): string =>
  JSON.stringify(v, (_k, x: unknown) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x as Record<string, unknown>).sort(([p], [q]) => (p < q ? -1 : 1)))
      : x,
  );

/** Deep equal of two lists; used to skip a command when nothing changed. */
export const sameShared = (a: readonly SavedAnalysis[], b: readonly SavedAnalysis[]): boolean => canon(a) === canon(b);
