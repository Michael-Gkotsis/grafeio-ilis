// «Ανταλλαγή υπηρεσιών» (Michael, 1/12, 7b): δύο κελιά του ημερολογίου (ή η ενέργεια στις Θέσεις) αλλάζουν υπηρεσία.
// (α) δύο υπηρεσίες, ίδια ή άλλη μέρα: ο καθένας παίρνει τη θέση του άλλου εκείνη τη μέρα· (β) μία υπηρεσία και ΚΕΝΟ κελί άλλου την ΙΔΙΑ μέρα:
// η υπηρεσία περνά σε αυτόν. Καθαρή λογική, κοινή για την εντολή swapDuties (commands.ts) και το παράθυρο της οθόνης.
// Οι έλεγχοι είναι της «Αλλαγής» (swapPosts): guardUnavailable = κατάσταση, δυνατότητα, 2η υπηρεσία, ανάπαυση, όριο, Σ.Ι./ένοπλη θέση.
import { dm, type ISODate } from './dates';
import { postTxt, shortName, type AppState, type Guards, type Post } from './domain';
import { dutyStats, guardUnavailable, monthDuties, onceWho, postBy, postsOn, seatMap, stayPos } from './rules';

export interface SwapCell { pid: number; date: ISODate; k?: string }   // k = η θέση του· χωρίς k = κενό κελί
export interface SwapSeat { date: ISODate; post: Post }
export interface SwapMove { pid: number; from: SwapSeat | null; to: SwapSeat | null }   // from = η υπηρεσία που αφήνει, to = αυτή που παίρνει
export interface SwapPlan {
  hard: string | null;            // δεν γίνεται ούτε με αιτία
  soft: string[];                 // κανόνες που σπάνε (θέλουν αιτία)
  past: ISODate[];                // μέρες που πέρασαν (θέλουν ξεκλείδωμα)
  moves: SwapMove[];              // ένα ανά άτομο: τι παίρνει και τι αφήνει
  guards: Guards | null;          // το ημερολόγιο μετά την ανταλλαγή
  hol: { pid: number; before: number; after: number }[];       // αργίες/ΣΚ του καθενός (όπως ο Έλεγχος υπηρεσιών)
  month: { pid: number; ym: string; before: number; after: number }[];   // υπηρεσίες του μήνα, για κάθε μήνα που αλλάζει
  stay: string[];                 // θέσεις με «Ίδια άτομα»: αλλάζει μόνο αυτή η μέρα, όχι η ομάδα της περιόδου (πλήρης έλεγχος 4/12)
}
const bad = (hard: string): SwapPlan => ({ hard, soft: [], past: [], moves: [], guards: null, hol: [], month: [], stay: [] });

export function swapPlan(s: AppState, a: SwapCell, b: SwapCell, today: ISODate): SwapPlan {
  if (a.pid === b.pid) return bad('Διάλεξε δύο διαφορετικούς στρατιώτες');
  if (!a.k && !b.k) return bad('Κανένα από τα δύο κελιά δεν έχει υπηρεσία');
  const pm = seatMap(s); const nm = (id: number) => (pm.get(id) ? shortName(pm.get(id)!) : '?');
  const seatOf = (c: SwapCell): Post | null | string => {
    if (!c.k) return null;
    const post = postsOn(s.settings, c.date).find(x => x.k === c.k);
    if (!post) return 'Η θέση ' + (postBy(s, c.k)?.label || c.k) + ' δεν υπάρχει ' + dm(c.date);
    if ((s.guards[c.date] || {})[c.k] !== c.pid) return nm(c.pid) + ': δεν έχει πια την υπηρεσία ' + post.label + ' ' + dm(c.date);
    return post;
  };
  const sa = seatOf(a), sb = seatOf(b);
  if (typeof sa === 'string') return bad(sa); if (typeof sb === 'string') return bad(sb);
  const g: Guards = { ...s.guards };
  const set = (date: ISODate, k: string, pid: number) => { g[date] = { ...(g[date] || {}), [k]: pid }; };
  const moves: SwapMove[] = [];
  if (sa && sb) {
    set(a.date, a.k!, b.pid); set(b.date, b.k!, a.pid);
    const A = { date: a.date, post: sa }, B = { date: b.date, post: sb };
    moves.push({ pid: a.pid, from: A, to: B }, { pid: b.pid, from: B, to: A });
  } else {
    // μία υπηρεσία + κενό κελί του άλλου: ίδια μέρα
    const [duty, empty, post] = sa ? [a, b, sa] : [b, a, sb as Post];
    if (duty.date !== empty.date) return bad('Το κενό κελί πρέπει να είναι την ίδια μέρα με την υπηρεσία');
    set(duty.date, duty.k!, empty.pid);
    const X = { date: duty.date, post };
    moves.push({ pid: duty.pid, from: X, to: null }, { pid: empty.pid, from: null, to: X });
  }
  const work: AppState = { ...s, guards: g };
  // κανόνες: ο καθένας στη νέα θέση και μέρα του (ο ίδιος έλεγχος με την «Αλλαγή»)
  const soft: string[] = [];
  for (const m of moves) {
    if (!m.to) continue;
    const r = guardUnavailable(work, m.to.date, m.pid, m.to.post.k);
    if (r) soft.push(nm(m.pid) + ' (' + dm(m.to.date) + ', ' + m.to.post.label + '): ' + r);
  }
  const past = [...new Set(moves.flatMap(m => [m.from?.date, m.to?.date]).filter((d): d is ISODate => !!d))].filter(d => d < today).sort();
  const sb4 = dutyStats(s), sa4 = dutyStats(work); const pids = moves.map(m => m.pid);
  const hol = pids.map(pid => ({ pid, before: sb4.get(pid)?.hol || 0, after: sa4.get(pid)?.hol || 0 }));
  const month: SwapPlan['month'] = [];
  for (const m of moves) for (const d of new Set([a.date, b.date])) {
    const ym = d.slice(0, 7); if (month.some(x => x.pid === m.pid && x.ym === ym)) continue;
    const before = monthDuties(s, d, m.pid, undefined, true), after = monthDuties(work, d, m.pid, undefined, true);
    if (before !== after) month.push({ pid: m.pid, ym, before, after });
  }
  const stay = [...new Set(moves.flatMap(m => {
    const ps = m.from && stayPos(m.from.post.stay, m.from.date); if (!m.from || !ps) return [];
    return [m.from.post.label + ': «Ίδια άτομα» ' + dm(ps.start) + '–' + dm(ps.end) + '. Αλλάζει μόνο η ' + dm(m.from.date) + ', τις άλλες μέρες μένει η ίδια ομάδα.'];
  }))];
  return { hard: null, soft, past, moves, guards: g, hol, month, stay };
}

// «Μετρά για 1»: όποιος άλλαξε αριθμό υπηρεσιών σε μια μέρα χάνει την παλιά απάντηση (ισχύει μόνο για τον αριθμό που ρωτήθηκε)· η οθόνη ξαναρωτά αν έγιναν 2
export function swapOnce(s: AppState, next: Guards, moves: SwapMove[]): AppState['dutyOnce'] {
  if (!s.dutyOnce) return s.dutyOnce;
  const n = (gg: Guards, state: AppState, d: ISODate, pid: number) => Object.values(gg[d] || {}).filter(x => x === pid).length + (state.dutyLog?.[d] || []).filter(e => e.pid === pid).length;
  let once = s.dutyOnce;
  for (const m of moves) for (const d of new Set([m.from?.date, m.to?.date])) {
    const who = onceWho(s, m.pid); if (!d || !who || !once?.[d]?.includes(who)) continue;
    if (n(s.guards, s, d, m.pid) === n(next, s, d, m.pid)) continue;
    const list = once[d].filter(x => x !== who); once = { ...once }; if (list.length) once[d] = list; else delete once[d];
  }
  return once;
}

// κείμενο ιστορικού: ονόματα, μέρες και θέσεις και των δύο
export function swapText(s: AppState, m: SwapMove[]): string {
  const pm = seatMap(s); const sd = (x: SwapSeat | null) => (x ? dm(x.date) + ' ' + postTxt(x.post) : 'κενό');
  return m.map(x => shortName(pm.get(x.pid)!) + ' (' + sd(x.from) + ' → ' + sd(x.to) + ')').join(' ↔ ');
}
