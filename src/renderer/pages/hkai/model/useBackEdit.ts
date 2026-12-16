// The saves of «Στήσιμο › Πίσω σελίδα»: the own parts and the format of the officers, one command each.
// Purpose: `useBackEdit(sec)` gives the saved parts and `savePart`, `removePart`, `shiftPart`, `flipPart`, `saveOff`; each runs ONE
//   `setSettings` of `hkai` (one undo), like the switches of `useHkaiSections`.
// Does NOT: draw, hold a draft (the panel does) or count lines.
// Owner layer: renderer/pages/hkai. Why: PC.6c (Michael 15/12, mockup C14).
// Covering test: test/pc6c-parts-screen.test.ts.
import type { HkOffFmt, HkPart, HkaiSettings } from '../../../../core/model/hkaiSettings';
import { useStore } from '../../../shared/model';
import { dropPart, movePart, putPart } from './partsEdit';

/** What the panels can do; every function answers whether the command ran. */
export interface BackEdit {
  parts: HkPart[];
  offFmt: HkOffFmt | undefined;
  savePart: (part: HkPart, text: string) => Promise<boolean>;
  removePart: (id: string) => Promise<boolean>;
  shiftPart: (id: string, dir: -1 | 1) => Promise<boolean>;
  flipPart: (id: string, on: boolean) => Promise<boolean>;
  saveOff: (fmt: HkOffFmt | undefined) => Promise<boolean>;
}

/** @param sec the result of `useHkaiSections` (its `cur` and `save`) */
export function useBackEdit(sec: {
  cur: HkaiSettings;
  save: (h: HkaiSettings, text: string) => Promise<unknown>;
}): BackEdit {
  const { state } = useStore();
  const cur = sec.cur;
  const parts = cur.parts ?? state.settings.hkai?.parts ?? [];
  // why: an empty list is not stored, so a unit with no own part keeps exactly the settings it had
  const withParts = (next: HkPart[]): HkaiSettings => {
    const { parts: _old, ...rest } = cur;
    return next.length ? { ...rest, parts: next } : rest;
  };
  const run = async (next: HkPart[], text: string): Promise<boolean> => !!(await sec.save(withParts(next), text));
  return {
    parts,
    offFmt: cur.offFmt,
    savePart: (part, text) => run(putPart(parts, part), text),
    removePart: (id) => run(dropPart(parts, id), 'βγήκε ενότητα της πίσω σελίδας'),
    shiftPart: (id, dir) => run(movePart(parts, id, dir), 'άλλαξε η σειρά των ενοτήτων της πίσω σελίδας'),
    flipPart: (id, on) =>
      run(
        parts.map((p) => {
          if (p.id !== id) return p;
          const { on: _on, ...rest } = p;
          return on ? rest : { ...rest, on: false as const };
        }),
        (on ? 'άνοιξε' : 'έκλεισε') + ' ενότητα της πίσω σελίδας',
      ),
    saveOff: async (fmt) => {
      const { offFmt: _o, ...rest } = cur;
      const empty = !fmt || (!fmt.fmt?.trim() && !fmt.dash && !fmt.svc?.length);
      return !!(await sec.save(empty ? rest : { ...rest, offFmt: fmt }, 'γραμμή «Αξιωματικοί»'));
    },
  };
}
