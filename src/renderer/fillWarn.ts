// «Χωρίς άλλη επιλογή»: η αυτόματη συμπλήρωση γράφει ΜΙΑ παράγραφο («<κεφαλή>. Χωρίς άλλη επιλογή: α· β· γ»).
// Εδώ σπάει σε κεφαλή και γραμμές, και κάθε γραμμή σε θέση / άτομο / αιτία. Καθαρές συναρτήσεις: δεν αλλάζουν το κείμενο
// που γράφει το shared (το διαβάζουν και τεστ). Ό,τι δεν αναγνωριστεί μένει ολόκληρο ως αιτία.
import { dow, parseD, type ISODate } from '../shared/dates';

const SEP = '. Χωρίς άλλη επιλογή: ';
// Ο διαχωριστής των γραμμών είναι «· » χωρίς κενό πριν και με κεφαλαίο ή αριθμό μετά: έτσι δεν σπάνε το «κενή· μόνο» και το « · »
const SPLIT = /(?<! )· (?=[0-9A-ZΑ-ΩΆΈΉΊΌΎΏ])/;

export function splitFill(text: string): { head: string; items: string[] } {
  const i = (text || '').indexOf(SEP);
  if (i < 0) return { head: text || '', items: [] };
  return { head: text.slice(0, i), items: text.slice(i + SEP.length).split(SPLIT).map(x => x.trim()).filter(Boolean) };
}

export interface WarnPart { day?: string; seat?: string; who?: string; why: string }
// όνομα στρατιώτη (shortName): κεφαλαία, ίσως «του Πατρώνυμο» στο τέλος· ετικέτα θέσης έχει πεζά («Σκοπός…»)
const nameLike = (w: string) => w.length > 0 && !/\p{Ll}/u.test(w.replace(/\sτου\s.*$/u, ''));

export function warnParts(item: string, labelToCode?: Map<string, string> | Record<string, string>): WarnPart {
  try {
    const code = (l: string) => (labelToCode instanceof Map ? labelToCode.get(l) : labelToCode?.[l]) || l;
    const known = (l: string) => (labelToCode instanceof Map ? labelToCode.has(l) : labelToCode ? l in labelToCode : null);
    let s = (item || '').trim(); let day: string | undefined;
    // «05/12 …» (συμπλήρωση μήνα) και «05/12: …» (αργίες, όριο, στελέχη)
    let m = /^(\d{2}\/\d{2})(?: |: )/.exec(s); if (m) { day = m[1]; s = s.slice(m[0].length); }
    m = /^(\d{2}\/\d{2}): /.exec(s); if (m) { day = day || m[1]; s = s.slice(m[0].length); }
    // 3. «Τετ 02/12 · Σ3α: Χ μένει μόνο ως…»
    m = /^\p{L}{2,4} (\d{2}\/\d{2}) · ([^:]+?): (.+)$/u.exec(s);
    if (m) return { day: day || m[1], seat: code(m[2]), why: m[3] };
    // 1. «ΚΑΡΑΛΗΣ Ν. (Σκοπός 3ης σκοπιάς (α)): ΕΟ: …»
    const e = s.indexOf('): ');
    if (e > 0) {
      const head = s.slice(0, e + 1); const p = head.indexOf(' (');
      if (p > 0 && nameLike(head.slice(0, p))) return { ...(day ? { day } : {}), who: head.slice(0, p), seat: code(head.slice(p + 2, -1)), why: s.slice(e + 3) };
    }
    // 2. «Θαλαμοφύλακας 3ος: μπήκε ένοπλος…», «<θέση>: κενή· μόνο ο … μπορούσε»
    const c = s.indexOf(': ');
    if (c > 0) {
      const label = s.slice(0, c); const k = known(label);
      if (k === true || (k === null && label.length <= 40 && !/^Μόνιμος /.test(label))) return { ...(day ? { day } : {}), seat: code(label), why: s.slice(c + 2) };
    }
    return { ...(day ? { day } : {}), why: s };
  } catch { return { why: item }; }
}

// «02/12» → «Τετ 02/12»: η χρονιά είναι η πρώτη που δίνει μέρα όχι πριν από ref (η μέρα της ενέργειας, με περιθώριο ενός μήνα)
export function dayLabel(ddmm: string, ref: ISODate): string {
  try {
    const [d, mo] = ddmm.split('/'); const y0 = +ref.slice(0, 4);
    for (const y of [y0, y0 + 1]) { const iso = (y + '-' + mo + '-' + d) as ISODate; if (parseD(iso).getMonth() + 1 === +mo && iso >= ref.slice(0, 8) + '01') return dow(iso) + ' ' + ddmm; }
    return ddmm;
  } catch { return ddmm; }
}

// ετικέτα θέσης → κωδικός (ή σύντομο όνομα) για το warnParts
export const labelMap = (posts: { label: string; short: string; code?: string }[]): Map<string, string> => new Map(posts.map(x => [x.label, x.code || x.short]));
// μία γραμμή κειμένου για μήνυμα: «Σ3α · ΚΑΡΑΛΗΣ Ν.: ΕΟ: σκοπιά μόνο αν δεν υπάρχει άλλος»
export function warnLine(w: WarnPart): string {
  const head = [w.day, w.seat, w.who].filter(Boolean).join(' · ');
  return head ? head + ': ' + w.why : w.why;
}
// Γραμμή κενής θέσης («Θ3: κενή· μόνο ο Χ μπορούσε…», #556): δεν μπήκε κανείς, άρα δεν είναι «χωρίς άλλη επιλογή» (πλήρης έλεγχος 4/12)
export const isEmptyWhy = (item: string): boolean => /: κενή· /.test(item);
// οι γραμμές χωριστά: forced = μπήκαν χωρίς άλλη επιλογή, empty = γιατί έμεινε κενή μια θέση
export function warnKinds(items: string[]): { forced: string[]; empty: string[] } {
  return { forced: items.filter(x => !isEmptyWhy(x)), empty: items.filter(isEmptyWhy) };
}
// «2 χωρίς άλλη επιλογή, 1 κενή» (ό,τι υπάρχει από τα δύο)
export function warnCount(items: string[]): string {
  const { forced, empty } = warnKinds(items);
  return [forced.length ? forced.length + ' χωρίς άλλη επιλογή' : '', empty.length ? empty.length + (empty.length === 1 ? ' κενή' : ' κενές') : ''].filter(Boolean).join(', ');
}
// το μήνυμα (toast) μιας αυτόματης συμπλήρωσης: με «Χωρίς άλλη επιλογή» κίτρινο με λίστα, αλλιώς το απλό πράσινο
export function fillToast(text: string, cmdText: string, filled: number, labels: Map<string, string>): { text: string; title?: string; tone?: 'warn'; items?: string[] } {
  const { items } = splitFill(cmdText);
  if (!items.length) return { text };
  return { tone: 'warn', title: 'Συμπληρώθηκαν ' + filled + (filled === 1 ? ' θέση' : ' θέσεις') + ', ' + warnCount(items), text, items: items.map(x => warnLine(warnParts(x, labels))) };
}
