// The bar at the bottom of a screen «Χάρτης…»: one sentence that says what is missing before the app can use the map
// (or that the map is complete), and the two saves.
//
// Purpose: `MapFoot`, `footSay`, `FOOT_READY`.
// Does NOT: decide what is missing (model/draft.ts `whyNotReady`, core `hkWhyNot`, model/moved.ts `movedWhy`) or save.
// Owner layer: renderer/features/cell-map.
// Why: Έντυπα redesign step H (plan `designs/entypa-ux-2026-12-05/sxedio.md` section 6): the same bottom bar as «Νέο
//   έντυπο». Before, what was missing showed only as the tip of the closed button. The services screen and the ΗΚΑΙ
//   screen had the same footer twice.
// Covering test: test/cell-map-foot.test.ts.
import { Button } from '../../../shared/ui';
import { MOVED_LATER } from '../model/moved';

const LATER_TIP = 'Ο χάρτης μένει μισός. Μέχρι να τον τελειώσεις, το έντυπο αυτό δεν βγαίνει.';

/** The sentence of the bar when nothing is missing. */
export const FOOT_READY =
  'Ο χάρτης είναι πλήρης. Η εφαρμογή γράφει μόνο στα κελιά του χάρτη· τα κείμενα και οι τύποι του αρχείου σου δεν αλλάζουν ποτέ.';

// how many names of a list the bar shows (a form of another unit can lack 20 services: the panel has them all)
const NAMES = 3;

// «Θέσεις χωρίς κελί: Α, Β, Γ, Δ, Ε» → «Θέσεις χωρίς κελί: Α, Β, Γ και 2 ακόμα»; a reason that is already cut («…») stays
function fewNames(why: string): string {
  const at = why.indexOf(': ');
  if (at < 0 || why.endsWith('…')) return why;
  const names = why.slice(at + 2).split(', ');
  if (names.length <= NAMES) return why;
  return why.slice(0, at + 2) + names.slice(0, NAMES).join(', ') + ' και ' + (names.length - NAMES) + ' ακόμα';
}

/**
 * The sentence of the bar. `why` = why «Αποθήκευση και χρήση» is closed ('' = it is open); `ask` = something is
 * missing (the sentence is then drawn in the colour of the text, not in the quiet colour). A long list of names is
 * cut to the first three and a count.
 */
export function footSay(why: string): { text: string; ask: boolean } {
  if (!why) return { text: FOOT_READY, ask: false };
  const text = fewNames(why);
  return { text: /[.…;·!]$/.test(text) ? text : text + '.', ask: true };
}

/** Props of `MapFoot`. */
export interface MapFootProps {
  /** Why «Αποθήκευση και χρήση» is closed; '' = open. */
  why: string;
  /** The map has no cell yet (or the file is still being read): «Αποθήκευση για αργότερα» is closed. */
  empty: boolean;
  /** «Το αρχείο άλλαξε» is on the screen: the tip of «for later» says what the app does until then. */
  moved: boolean;
  /** `true` = «Αποθήκευση και χρήση», `false` = «Αποθήκευση για αργότερα». */
  save: (use: boolean) => void;
}

/** The sentence and the two saves. */
export function MapFoot({ why, empty, moved, save }: MapFootProps) {
  const say = footSay(why);
  return (
    <>
      <span className={say.ask ? 'cmap__say cmap__say--ask' : 'cmap__say'}>{say.text}</span>
      <Button
        variant="outline"
        disabled={empty}
        why="Ο χάρτης δεν έχει κανένα κελί"
        data-tip={moved ? MOVED_LATER : LATER_TIP}
        onClick={() => save(false)}
      >
        Αποθήκευση για αργότερα
      </Button>
      <Button disabled={!!why} why={why || undefined} onClick={() => save(true)}>
        Αποθήκευση και χρήση
      </Button>
    </>
  );
}
