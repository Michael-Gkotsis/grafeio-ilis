// The own parts of the back page of the ΗΚΑΙ: the pure changes of the list and the words of its sources.
// Purpose: `newPart`, `putPart`, `dropPart`, `movePart`, `partDirty`, `partProblem`, the choices of a source (`stateChoices`,
//   `svcChoices`) and the sample lines of a format (`sampleFmt`). Every function returns a new list; the hook saves it.
// Does NOT: read the state of the app for the lines of a day (core/hkai/hkOwnParts.ts) or save (useBackEdit.ts).
// Owner layer: renderer/pages/hkai. Why: PC.6c (Michael 15/12, mockup C14): the user adds parts to the back page from any list.
// Covering test: test/pc6c-parts-screen.test.ts.
import { personFmt } from '../../../../core/cadre/hkOff';
import { hkStateRows } from '../../../../core/hkai/hkStates';
import {
  HK_FMT_MAX,
  HK_PARTS_MAX,
  HK_PART_TITLE_MAX,
  HK_PERSON_FMT,
  type HkPart,
  type HkPartSrc,
} from '../../../../core/model/hkaiSettings';
import type { Settings } from '../../../../core/model/settings';
import { blocksOf } from '../../../../core/model/settingsAccess';

/** The kinds of source «+ Νέα ενότητα…» offers, with their words. */
export const PART_KINDS: [HkPartSrc['k'], string, string][] = [
  ['state', 'Άτομα σε κατάσταση της ΗΚΑΙ', 'Όσοι είναι σήμερα σε μια στήλη της ΗΚΑΙ, π.χ. ΕΥ ή Νοσοκομείο.'],
  ['svc', 'Λίστα υπηρεσίας της μέρας', 'Οι άνδρες που έχουν σήμερα θέση σε μία ή περισσότερες υπηρεσίες.'],
  ['text', 'Κείμενο με τιμές «{{»', 'Ένα κείμενο που γράφεις εσύ, με λέξεις όπως η ημερομηνία ή η δύναμη.'],
];

/** The ready formats of a person: {1} βαθμός, {2} Ο/Σ, {3} επώνυμο, {4} όνομα, {5} τηλέφωνο. */
export const PERSON_FMTS: string[] = [HK_PERSON_FMT, '{1} {3} {4}', '{3} {4}', '{1} ({2}) {3} {4}, {5}'];

/** The words of the parts of a person format, for the buttons that add `{n}`. */
export const FMT_PART_WORDS = ['Βαθμός', 'Ο/Σ', 'Επώνυμο', 'Όνομα', 'Τηλέφωνο'];

const SAMPLE = ['ΛΓΟΣ', 'ΠΖ', 'ΑΛΦΑ', 'ΑΝΤΩΝΙΟΣ', '6900000000'];
/** A format written for an example person (no real data), for the line under the field. */
export const sampleFmt = (fmt: string): string =>
  personFmt(fmt, (part) => SAMPLE[['rank', 'spec', 'last', 'first', 'phone'].indexOf(part)] ?? '');

/** The columns of the ΗΚΑΙ a part can take people from: [key, name]. */
export const stateChoices = (st: Settings): [string, string][] => hkStateRows(st).map((r) => [r.key, r.name]);

/** The duties a part can take people from: [id, name]; deleted duties are left out. */
export const svcChoices = (st: Settings): [string, string][] =>
  blocksOf(st)
    .filter((b) => !b.gone)
    .map((b) => [b.id, b.name]);

/** The smallest free id «p1», «p2»… */
export const newPartId = (parts: HkPart[]): string => {
  const used = new Set(parts.map((p) => p.id));
  return (
    'p' + (Array.from({ length: used.size + 1 }, (_, i) => i + 1).find((n) => !used.has('p' + n)) ?? used.size + 1)
  );
};

/** A new part of a kind, at the end of the list, with a title from its source. */
export function newPart(parts: HkPart[], st: Settings, kind: HkPartSrc['k']): HkPart {
  const id = newPartId(parts);
  if (kind === 'text') return { id, title: 'ΝΕΑ ΕΝΟΤΗΤΑ', src: { k: 'text', text: '' } };
  if (kind === 'svc') return { id, title: 'ΥΠΗΡΕΣΙΑ', src: { k: 'svc', ids: [] } };
  const [col, name] = stateChoices(st)[0] ?? ['', 'ΚΑΤΑΣΤΑΣΗ'];
  return { id, title: name.toUpperCase(), src: { k: 'state', col } };
}

/** The list with `part` put in place of the one with its id, or at the end when it is new. */
export const putPart = (parts: HkPart[], part: HkPart): HkPart[] =>
  parts.some((p) => p.id === part.id) ? parts.map((p) => (p.id === part.id ? part : p)) : [...parts, part];

/** The list without the part. */
export const dropPart = (parts: HkPart[], id: string): HkPart[] => parts.filter((p) => p.id !== id);

/** The list with the part one place earlier (-1) or later (1); the same list at the edge. */
export function movePart(parts: HkPart[], id: string, dir: -1 | 1): HkPart[] {
  const i = parts.findIndex((p) => p.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= parts.length) return parts;
  const out = [...parts];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

/** Whether the draft differs from the saved part. */
export const partDirty = (draft: HkPart, saved: HkPart | undefined): boolean =>
  JSON.stringify(draft) !== JSON.stringify(saved);

/** The Greek sentence of what stops a part from being saved, or null. */
export function partProblem(part: HkPart, count: number, isNew: boolean): string | null {
  if (isNew && count >= HK_PARTS_MAX) return 'Η πίσω σελίδα έχει ήδη ' + HK_PARTS_MAX + ' δικές σου ενότητες.';
  if (part.title.length > HK_PART_TITLE_MAX) return 'Ο τίτλος έχει πολλά γράμματα (έως ' + HK_PART_TITLE_MAX + ').';
  if ((part.fmt?.length ?? 0) > HK_FMT_MAX) return 'Η μορφή έχει πολλά γράμματα (έως ' + HK_FMT_MAX + ').';
  if (part.src.k === 'svc' && !part.src.ids.length) return 'Διάλεξε τουλάχιστον μία υπηρεσία.';
  if (part.src.k === 'state' && !part.src.col) return 'Διάλεξε μια στήλη της ΗΚΑΙ.';
  return null;
}
