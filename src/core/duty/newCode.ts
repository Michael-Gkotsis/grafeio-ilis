// The code of a new service («Νέα υπηρεσία», step «Όνομα και θέσεις»): a proposal from its name and the checks.
// Purpose: `proposeCode` (first letter of the name + the first free number), `codesFor` (one code for each post from the
//   code typed), `codeProblem` (why a typed code cannot be used: empty, an absence code, already used).
// Does NOT: save anything or change a code that exists (`editBlock` and `codeErrors` do that).
// Owner layer: core/duty (no fs, no Electron, no React). Why: P-016: every new service got «Υ1, Υ2…» and the check grid
//   could not tell two services apart; the clerk now sees and can change the code before the service exists.
// Covering test: test/pr217-new-service.test.ts.
import { codeKey } from '../model/codes';
import type { Settings } from '../model/settings';
import { everyBlock } from '../model/settingsAccess';
import { isAbsCode } from './dutyCodes';

/** The codes in use in the unit, as keys (`codeKey`), over every form. */
const usedKeys = (st: Settings): Set<string> =>
  new Set(everyBlock(st).flatMap((b) => b.posts.flatMap((p) => (p.code ? [codeKey(p.code)] : []))));

/** The first letter of the name in capitals, with no accent; «Υ» when the name has no letter. */
const letterOf = (name: string): string => {
  const plain = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  return /[Α-ΩA-Z]/.exec(plain)?.[0] ?? 'Υ';
};

/** Splits «Π12» into the head «Π» and the number 12 (no trailing number = 1). */
const split = (code: string): { head: string; n: number } => {
  const m = /^(.*?)(\d+)$/.exec(code.trim());
  return m ? { head: m[1], n: +m[2] } : { head: code.trim(), n: 1 };
};

/**
 * One code for each post of a service: `base` for one post; for many the number grows («Π1», «Π2», «Π3»), a code with
 * no number gets 1, 2, 3 after it.
 */
export function codesFor(base: string, count: number): string[] {
  const code = base.trim();
  if (!code) return [];
  if (count <= 1) return [code];
  const { head, n } = split(code);
  return Array.from({ length: count }, (_, i) => head + (n + i));
}

/**
 * The code a new service starts with: the first letter of its name and the smallest number for which no post of the
 * unit has the code (all `count` codes are free).
 */
export function proposeCode(st: Settings, name: string, count = 1): string {
  const used = usedKeys(st);
  const head = letterOf(name);
  for (let n = 1; ; n++) {
    const list = codesFor(head + n, count);
    if (list.every((c) => !used.has(codeKey(c)))) return head + n;
  }
}

/** Why a typed code cannot be used (`''` = it can): the codes of the posts must be new in the unit. */
export function codeProblem(st: Settings, code: string, count: number): string {
  if (!code.trim()) return 'Λείπει: Κωδικός';
  if (/\s/.test(code.trim())) return 'Ο κωδικός δεν έχει κενά';
  const list = codesFor(code, count);
  const bad = list.find((c) => isAbsCode(c));
  if (bad) return 'Το «' + bad + '» μοιάζει με κωδικό απουσίας (με τελεία ή κάθετο)';
  const used = usedKeys(st);
  const dup = list.find((c) => used.has(codeKey(c)));
  return dup ? 'Ο κωδικός «' + dup + '» υπάρχει ήδη σε άλλη υπηρεσία' : '';
}
