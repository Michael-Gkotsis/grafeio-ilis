// The warning of a paper whose header picture is not on this PC.
//
// Purpose: `pictureWarnings` (one sentence for the pictures a paper would use and does not find), `hasDesksOn`,
//   `NEXT_EXCHANGE` (the words about a file that the desks bring).
// Does NOT: write or look for the picture elsewhere (`imageForOutput` does).
// Owner layer: main (architecture), `shared/images`.
// Why: the writers leave a missing picture out, so without this the user gets a paper with no emblem and no word. The
//   caller asks once per result.
// Covering test: test/levels-pack-pics.test.ts.
import fs from 'fs';
import path from 'path';
import { headFor } from '../../../core/forms/docHead';
import type { Settings } from '../../../core/model/settings';
import type { SigForm } from '../../../core/forms/sigs';
import { hasDesks, readOrg } from '../../../core/org';
import { imageDir, imageForOutput } from './store';

export const NEXT_EXCHANGE = 'Θα έρθει με την επόμενη ανταλλαγή.';
const MISSING = 'Λείπει το έμβλημα από αυτόν τον υπολογιστή· το χαρτί βγήκε χωρίς αυτό.';

/** True when the office of the data folder has more than one desk; false on any read problem. */
export function hasDesksOn(dir: string): boolean {
  try {
    const json: unknown = JSON.parse(fs.readFileSync(path.join(dir, 'org.json'), 'utf8'));
    return hasDesks(readOrg(json, () => ''));
  } catch {
    return false;
  }
}

/**
 * @param images the own pictures of an Έντυπο
 * @returns no line, or the one line, when the header of `form` or `images` name a picture with no file
 */
export function pictureWarnings(
  s: Settings,
  form: SigForm,
  headId: string | null | undefined,
  images: readonly { id?: string }[] = [],
  dir = imageDir(),
): string[] {
  const head = headFor(s, form, headId)?.z.flat() ?? [];
  const ids = [...head.map((i) => (i.k === 'img' ? i.id : '')), ...images.map((i) => i.id ?? '')];
  if (!ids.some((id) => id && !imageForOutput(dir, id, false))) return [];
  return [`${MISSING} ${hasDesksOn(dir) ? NEXT_EXCHANGE : 'Διάλεξέ το ξανά στις Επικεφαλίδες.'}`];
}
