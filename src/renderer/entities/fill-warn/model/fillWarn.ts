// «Χωρίς άλλη επιλογή»: splits the one-paragraph text of an auto-fill into a head and lines, and a line into seat / person / reason.
// Purpose: `splitFill`, `warnParts`, `dayLabel`, `labelMap`, `warnLine` and `fillToast`: pure functions for the toast
//   of the Θέσεις, the result of «Συμπλήρωσε τον μήνα…», the Ιστορικό and the list of the «Ημερολόγιο μήνα» (main #561).
// Does NOT: change the text that core writes (tests read it) or draw anything (ui/WarnList.tsx). What a line does not
//   match stays whole as its reason.
// Owner layer: renderer/entities/fill-warn. Why: display only, so it lives in the renderer; three pages and the
//   toast read it, and FSD forbids a page importing a page.
// Covering test: test/fill-warn.test.ts.
import { dow, parseD, type ISODate } from '../../../../core/lib/dates';
import { NO_WEAPON_TXT } from '../../../../core/duty/weaponWarn';

/** What the auto-fill writes between the head and the lines. */
const SEP = '. Χωρίς άλλη επιλογή: ';
// A line ends at «· » with no space before it and a capital or a digit after it: so «κενή· μόνο» and « · » stay whole.
const SPLIT = /(?<! )· (?=[0-9A-ZΑ-ΩΆΈΉΊΌΎΏ])/;

/**
 * Splits the text of an auto-fill command.
 * @param text e.g. `Υπηρεσίες 10/12: αυτόματη συμπλήρωση 18 θέσεων. Χωρίς άλλη επιλογή: Α (Β): γ· Δ (Ε): ζ`
 * @returns the head, and the lines (empty when the text has no «Χωρίς άλλη επιλογή» part)
 * @see test/fill-warn.test.ts
 */
export function splitFill(text: string): { head: string; items: string[] } {
  const i = (text || '').indexOf(SEP);
  if (i < 0) return { head: text || '', items: [] };
  return {
    head: text.slice(0, i),
    items: text
      .slice(i + SEP.length)
      .split(SPLIT)
      .map((x) => x.trim())
      .filter(Boolean),
  };
}

/** One line of the list: `day` as dd/mm, `seat` as a code (or the label), `who` as a short name, `why` the reason. */
export interface WarnPart {
  day?: string;
  seat?: string;
  who?: string;
  why: string;
}

// A soldier name (shortName) is in capitals, maybe with «του Πατρώνυμο» at the end; a seat label has lower case («Σκοπός…»).
const nameLike = (w: string) => w.length > 0 && !/\p{Ll}/u.test(w.replace(/\sτου\s.*$/u, ''));

/**
 * Splits one line into day, person, seat and reason; the seat label becomes its code when `labelToCode` knows it.
 * Never throws: a line that matches nothing comes back whole as `why`.
 * @param item e.g. `05/12 ΓΕΩΡΓΙΟΥ Σ. (Μαγειρεία 2ος): Παραπεμπτικό 401`
 * @param labelToCode seat label → code (see {@link labelMap}); without it a label up to 40 characters counts as a seat
 * @see test/fill-warn.test.ts
 */
export function warnParts(item: string, labelToCode?: Map<string, string> | Record<string, string>): WarnPart {
  try {
    const code = (l: string) => (labelToCode instanceof Map ? labelToCode.get(l) : labelToCode?.[l]) || l;
    const known = (l: string) =>
      labelToCode instanceof Map ? labelToCode.has(l) : labelToCode ? l in labelToCode : null;
    let s = (item || '').trim();
    let day: string | undefined;
    // «05/12 …» (month fill) and «05/12: …» (holidays, limit, cadre)
    let m = /^(\d{2}\/\d{2})(?: |: )/.exec(s);
    if (m) {
      day = m[1];
      s = s.slice(m[0].length);
    }
    m = /^(\d{2}\/\d{2}): /.exec(s);
    if (m) {
      day = day || m[1];
      s = s.slice(m[0].length);
    }
    // «Τετ 02/12 · Σ3α: Χ μένει μόνο ως…»
    m = /^\p{L}{2,4} (\d{2}\/\d{2}) · ([^:]+?): (.+)$/u.exec(s);
    if (m) return { day: day || m[1], seat: code(m[2]), why: m[3] };
    const at = day ? { day } : {};
    // «ΓΕΩΡΓΙΟΥ Α.: Ήθελε υπηρεσία 13/01: …» (a wish that was not kept: a name, no seat)
    m = /^([^:()]+): (Ήθελε .+)$/u.exec(s);
    if (m && nameLike(m[1])) return { ...at, who: m[1], why: m[2] };
    // «ΚΑΡΑΛΗΣ Ν. (Σκοπός 3ης σκοπιάς (α)): ΕΟ: …»
    const e = s.indexOf('): ');
    if (e > 0) {
      const head = s.slice(0, e + 1);
      const p = head.indexOf(' (');
      if (p > 0 && nameLike(head.slice(0, p)))
        return { ...at, who: head.slice(0, p), seat: code(head.slice(p + 2, -1)), why: s.slice(e + 3) };
    }
    // «Θαλαμοφύλακας 3ος: μπήκε ένοπλος…», «<θέση>: κενή· μόνο ο … μπορούσε»
    const c = s.indexOf(': ');
    if (c > 0) {
      const label = s.slice(0, c);
      const k = known(label);
      if (k === true || (k === null && label.length <= 40 && !/^Μόνιμος /.test(label)))
        return { ...at, seat: code(label), why: s.slice(c + 2) };
    }
    return { ...at, why: s };
  } catch {
    return { why: item };
  }
}

/**
 * «02/12» → «Τετ 02/12». The year is the first one that gives a day not before `ref` (the day of the action, with a month of margin).
 * @param ddmm dd/mm
 * @param ref ISODate of the action
 */
export function dayLabel(ddmm: string, ref: ISODate): string {
  try {
    const [d, mo] = ddmm.split('/');
    const y0 = +ref.slice(0, 4);
    for (const y of [y0, y0 + 1]) {
      const iso = `${y}-${mo}-${d}` as ISODate;
      if (parseD(iso).getMonth() + 1 === +mo && iso >= `${ref.slice(0, 8)}01`) return `${dow(iso)} ${ddmm}`;
    }
    return ddmm;
  } catch {
    return ddmm;
  }
}

/** Seat label → code (or the short name), for {@link warnParts}. */
export const labelMap = (posts: { label: string; short: string; code?: string }[]): Map<string, string> =>
  new Map(posts.map((x) => [x.label, x.code || x.short]));

/** One line of text for a toast: `Σ3α · ΚΑΡΑΛΗΣ Ν.: ΕΟ: σκοπιά μόνο αν δεν υπάρχει άλλος`. */
export function warnLine(w: WarnPart): string {
  const head = [w.day, w.seat, w.who].filter(Boolean).join(' · ');
  return head ? `${head}: ${w.why}` : w.why;
}

/**
 * True for the line of an empty seat («Θ3: κενή· μόνο ο Χ μπορούσε…»): nobody entered, so it is not «χωρίς άλλη επιλογή».
 * @decision Michael 4/12: full check of the app.
 */
export const isEmptyWhy = (item: string): boolean => /: κενή· /.test(item);

/** The lines apart: `forced` = entered with no other choice, `empty` = why a seat stayed empty. */
export function warnKinds(items: string[]): { forced: string[]; empty: string[] } {
  return { forced: items.filter((x) => !isEmptyWhy(x)), empty: items.filter(isEmptyWhy) };
}

/**
 * True for the line «Χωρίς αριθμό όπλου σε ένοπλη υπηρεσία»: a warning only (Michael 6/12), the man was not forced in for lack
 * of another choice (P-255 d).
 */
export const isWeaponWhy = (item: string): boolean => item.includes(NO_WEAPON_TXT);

/** True for a line about a wish or a «Όχι μαζί» pair (core/duty/wishFill.ts). */
export const isWishWhy = (item: string): boolean => /(: |^)(Ήθελε |Όχι μαζί με )/.test(item);

/**
 * The lines in four groups: `forced` (no other choice), `wish` (a wish or «Όχι μαζί»), `weapon` (no weapon number in an
 * armed seat), `empty`.
 */
export function warnSplit(items: string[]): { forced: string[]; wish?: string[]; weapon: string[]; empty: string[] } {
  const wish = items.filter(isWishWhy);
  const { forced, empty } = warnKinds(items.filter((x) => !isWishWhy(x)));
  const split = { forced: forced.filter((x) => !isWeaponWhy(x)), weapon: forced.filter(isWeaponWhy), empty };
  return wish.length ? { ...split, wish } : split;
}

/**
 * The text of an auto-fill with the «χωρίς αριθμό όπλου» lines taken out, for a unit with «Οπλισμός» closed. What is
 * stored stays; only what is shown.
 */
export function dropWeaponWarns(text: string): string {
  const { head, items } = splitFill(text);
  const kept = items.filter((x) => !isWeaponWhy(x));
  if (kept.length === items.length) return text;
  return kept.length ? head + SEP + kept.join('· ') : head;
}

/** «2 χωρίς άλλη επιλογή, 1 επιθυμία, 6 χωρίς αριθμό όπλου, 1 κενή»: what exists of the kinds, joined by a comma. */
export function warnCount(items: string[]): string {
  const { forced, wish = [], weapon, empty } = warnSplit(items);
  return [
    forced.length ? `${forced.length} χωρίς άλλη επιλογή` : '',
    wish.length ? `${wish.length} για επιθυμίες ή «Όχι μαζί»` : '',
    weapon.length ? `${weapon.length} χωρίς αριθμό όπλου` : '',
    empty.length ? `${empty.length}${empty.length === 1 ? ' κενή' : ' κενές'}` : '',
  ]
    .filter(Boolean)
    .join(', ');
}

/** What {@link fillToast} returns: the fields of a toast (`ToastIn`) that it sets. */
export interface FillToast {
  text: string;
  title?: string;
  tone?: 'warn';
  items?: string[];
}

/**
 * The toast of an auto-fill: with «Χωρίς άλλη επιλογή» lines it is yellow with the lines and a title with the counts,
 * else the plain green one (`{ text }`).
 * @param text the plain text of the toast
 * @param cmdText the text of the command that did the fill
 * @param filled how many seats got a person
 * @param labels see {@link labelMap}
 */
export function fillToast(text: string, cmdText: string, filled: number, labels: Map<string, string>): FillToast {
  const { items } = splitFill(cmdText);
  if (!items.length) return { text };
  return {
    tone: 'warn',
    title: `Συμπληρώθηκαν ${filled}${filled === 1 ? ' θέση' : ' θέσεις'}, ${warnCount(items)}`,
    text,
    items: items.map((x) => warnLine(warnParts(x, labels))),
  };
}
