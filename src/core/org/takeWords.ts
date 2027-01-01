// The lines after «Πάρε…» (L2.8): what happened to each package or answer, in Greek, with its tone.
//
// Purpose: `TakeFacts` (what main saw: the kind and the numbers), `lineWords` (the Greek sentence and the tone of one line),
//   `answerHint` (the info line for USB and file: the office below must be told: press «Στείλε…»).
// Does NOT: read a package, call the api or draw anything. The old `text` of a line stays as main made it (tests read it); the
//   screen uses these words when `facts` is there.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: the words live in core, the screen only draws the tone (the plan, Michael 15/12, screen 8: same tones as the result lines of 1.6).
// Covering test: test/levels-next.test.ts.
import { dm } from '../lib/dates';
import { ANSWER_OLD, waitingOf } from './answers';
import type { OrgFile } from './types';

/** What a taken file was. `answer*` = an answer from the office above (its sentence comes from `takeAnswer`). */
/** L6.3: `form` = numbers from an Excel form of an office with no app; `formEmpty` = such a form with no numbers yet (it stays in the shared folder). */
export type TakeKind = 'changes' | 'full' | 'seen' | 'needFull' | 'answer' | 'answerOld' | 'answerFull' | 'form' | 'formEmpty';

/** The facts main adds to a line. `at` = the time of the package, `copyAt` = the time of the copy that was kept. */
export interface TakeFacts {
  kind: TakeKind;
  office: string;
  rows?: number;
  at?: string;
  copyAt?: string;
  /** L3.5a: orders from the office above that came with an answer (`error` = they could not even be tried). */
  orders?: { done: number; failed: number; error?: string };
  /** L5.3: packages of offices further below that came inside this one (`full` of them were full copies). */
  relay?: { offices: number; full: number };
  /** L6.4: how many offices with no app brought new numbers inside this package. */
  sums?: number;
}

/** «+ νούμερα 2 γραφείων χωρίς εφαρμογή.» (L6.4). */
export const sumsWords = (n: number): string => `+ νούμερα ${n === 1 ? '1 γραφείου' : n + ' γραφείων'} χωρίς εφαρμογή.`;

/** «Μαζί: 3 γραφεία από κάτω (1 πλήρες)» (L5.3). */
export function relayWords(r: { offices: number; full: number }): string {
  const n = r.offices === 1 ? '1 γραφείο' : r.offices + ' γραφεία';
  const full = r.full === 0 ? '' : r.full === 1 ? ' (1 πλήρες)' : ` (${r.full} πλήρη)`;
  return `Μαζί: ${n} από κάτω${full}.`;
}

/** «Ήρθαν 3 αλλαγές από τη Μονάδα, 1 δεν έγινε.» (L3.5a), or '' when the answer had no orders. */
export function ordersWords(office: string, o: { done: number; failed: number; error?: string } | undefined): string {
  if (!o) return '';
  if (o.error) return `Οι αλλαγές από ${office} δεν έγιναν: ${o.error}`;
  const n = o.done + o.failed;
  const head = `${n === 1 ? 'Ήρθε 1 αλλαγή' : 'Ήρθαν ' + n + ' αλλαγές'} από ${office}`;
  if (!o.failed) return head + '.';
  return `${head}, ${o.failed === 1 ? '1 δεν έγινε' : o.failed + ' δεν έγιναν'}.`;
}

/** The tones of a line: read well, only information, something to do, wrong. */
export type LineTone = 'ok' | 'info' | 'warn' | 'bad';

const when = (at: string): string => dm(at.slice(0, 10)) + ' ' + at.slice(11, 16);
const changes = (n: number): string => (n === 1 ? '1 αλλαγή' : n + ' αλλαγές');

/**
 * The sentence and the tone of one line. `status` 'refused' is always `bad` and keeps its own text; a line with no `facts` keeps
 * its text too (`new` = ok, `old` = info).
 */
export function lineWords(line: { status: 'new' | 'old' | 'refused'; text: string; facts?: TakeFacts }): {
  text: string;
  tone: LineTone;
} {
  const { status, text, facts: f } = line;
  if (status === 'refused') return { text, tone: 'bad' };
  if (!f) return { text, tone: status === 'new' ? 'ok' : 'info' };
  const who = f.office ? f.office + ': ' : '';
  if (f.sums) {
    // the package itself was taken before: only the numbers are new, so «Δεν άλλαξε τίποτα» would be wrong
    if (f.kind === 'seen' && !f.relay && !f.orders)
      return { text: who + 'το πακέτο το είχα πάρει. Νέα ' + sumsWords(f.sums).slice(2), tone: 'ok' };
    const base = lineWords({ status, text, facts: { ...f, sums: undefined } });
    return { text: base.text + ' ' + sumsWords(f.sums), tone: base.tone };
  }
  if (f.relay) {
    const base = lineWords({ status, text, facts: { ...f, relay: undefined } });
    return { text: base.text + ' ' + relayWords(f.relay), tone: base.tone };
  }
  if (f.orders) {
    const orders = ordersWords(f.office || 'το γραφείο πάνω από εσένα', f.orders);
    const base = lineWords({ status, text, facts: { ...f, orders: undefined } });
    // an old position with orders did change something: «δεν άλλαξε κάτι» would be wrong
    const line = text === ANSWER_OLD ? orders : base.text + ' ' + orders;
    return { text: line, tone: f.orders.failed || f.orders.error ? 'warn' : base.tone };
  }
  switch (f.kind) {
    case 'changes':
      return {
        text: who + 'πήρα ' + changes(f.rows ?? 0) + (f.at ? ' (πακέτο ' + when(f.at) + ')' : '') + '.',
        tone: 'ok',
      };
    case 'full':
      return { text: who + 'πήρα πλήρες πακέτο' + (f.at ? ' (' + when(f.at) + ')' : '') + '.', tone: 'ok' };
    case 'seen':
      return { text: who + 'αυτό το πακέτο το είχα πάρει. Δεν άλλαξε τίποτα.', tone: 'info' };
    case 'needFull':
      return {
        text:
          who +
          'οι αλλαγές δεν ταιριάζουν με το αντίγραφο. ' +
          (f.copyAt
            ? 'Κράτησα το αντίγραφο της ' + dm(f.copyAt.slice(0, 10)) + ' και ζητώ'
            : 'Δεν έχω αντίγραφο και ζητώ') +
          ' πλήρες πακέτο.',
        tone: 'warn',
      };
    case 'answerFull':
      return { text, tone: 'warn' };
    case 'answerOld':
    case 'formEmpty':
      return { text, tone: 'info' };
    default:
      return { text, tone: 'ok' };
  }
}

/** The line after a take from USB or a file that left an answer to send, or null. The shared folder answers by itself. */
export function answerHint(
  lines: readonly { facts?: TakeFacts }[],
  org: OrgFile,
  place: 'file' | 'usb' | 'folder',
): string | null {
  if (place === 'folder') return null;
  const took = lines.some((l) => l.facts && ['changes', 'full', 'needFull'].includes(l.facts.kind));
  return took && org.children.some((c) => waitingOf(c) !== 'none')
    ? 'Για να μάθει το γραφείο που το έστειλε ότι τα πήρες, πάτα «Στείλε…» στη γραμμή του.'
    : null;
}
