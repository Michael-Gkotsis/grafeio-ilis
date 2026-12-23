// The question «Έχει ήδη ποινή» of step 3: its title, its choices and the dates each choice gives.
// Purpose: `punAsk`, null when there is nothing to ask.
// Does NOT: count days (`punPlace`, the same function the command uses) or draw.
// Owner layer: renderer/features/declare-status (pure, tested).
// Why: the dates the user reads must be the dates that are written.
// @decision Michael 23/12 (ΦΕΚ proposals 6 and 11)
// Covering test: test/pun-window.test.ts.
import { punPlace, punsOn, punWeight, type PunOrder, type PunPlace } from '../../../../core/statuses/punServe';
import type { Person } from '../../../../core/model/person';
import type { AppState } from '../../../../core/model/state';
import type { Status } from '../../../../core/model/status';
import { dm, dow, type ISODate } from '../../../../shared/dates';
import { upper } from '../../../../shared/text';

/** The question: what it says and the choice in force. */
export interface PunAsk {
  title: string;
  value: PunOrder;
  opts: { key: PunOrder; title: string; sub: string }[];
}

// by weight: 1 στέρηση εξόδου, 2 κράτηση, 3 φυλάκιση
const NOM = ['', 'στέρηση εξόδου', 'κράτηση', 'φυλάκιση'];
const SHORT = ['', 'στέρηση', 'κράτηση', 'φυλάκιση'];
const ART = ['', 'τη', 'την', 'τη'];
const GEN = ['', 'της στέρησης', 'της κράτησης', 'της φυλάκισης'];
const KEEP = { key: 'keep' as const, title: 'Μένουν οι μέρες που έγραψα', sub: '' };

interface Cmd {
  pids: number[];
  kind: string;
  from: ISODate;
  to: ISODate;
  punOrder: '' | PunOrder;
}

const span = (from: ISODate, to: ISODate) => (from === to ? dm(from) : dm(from) + ' ως ' + dm(to));

/** «Οι 3 μέρες της στέρησης συνεχίζουν μετά, 02/01 ως 04/01.» for every old penalty with days left. */
function leftText(at: PunPlace): string {
  return at.mark
    .map((x) => {
      const days = at.left.get(x.id) ?? [];
      if (!days.length) return '';
      const w = punWeight(x);
      const head =
        days.length === 1
          ? 'Η 1 μέρα ' + GEN[w] + ' συνεχίζει'
          : 'Οι ' + days.length + ' μέρες ' + GEN[w] + ' συνεχίζουν';
      return ' ' + head + ' μετά, ' + span(days[0], days[days.length - 1]) + '.';
    })
    .join('');
}

/** The choices for one man who has `old` penalties on the new days. */
function oneMan(s: AppState, cmd: Cmd, pid: number, old: Status[]): Omit<PunAsk, 'value'> {
  const w = punWeight({ type: 'PUN', kind: cmd.kind });
  const heavy = old.every((x) => punWeight(x) < w);
  const last = old.reduce((a, b) => (b.to > a.to ? b : a));
  const lw = punWeight(last);
  const after = punPlace(s, cmd, pid, 'after');
  const afterOpt = {
    key: 'after' as const,
    title: 'Αρχίζει μετά ' + ART[lw] + ' ' + SHORT[lw],
    sub: cmd.kind + ' ' + span(after.from, after.to) + '.',
  };
  const nowOpt = () => ({
    key: 'now' as const,
    title: 'Αρχίζει τώρα η ' + SHORT[w],
    sub: 'Είναι βαρύτερη.' + leftText(punPlace(s, cmd, pid, 'now')),
  });
  return {
    title: 'Έχει ήδη ' + NOM[lw] + ' ως ' + dow(last.to) + ' ' + dm(last.to),
    opts: heavy ? [nowOpt(), afterOpt, KEEP] : [afterOpt, KEEP],
  };
}

const shortName = (p: Person) => upper(p.last) + (p.first ? ' ' + upper(p.first.charAt(0)) + '.' : '');

/** The question for the chosen men; null when none has a penalty on these days, or the kind is not one of the three. */
export function punAsk(s: AppState, cmd: Cmd, pm: Map<number, Person>): PunAsk | null {
  if (!punWeight({ type: 'PUN', kind: cmd.kind }) || cmd.to < cmd.from) return null;
  const with_ = cmd.pids.map((pid) => ({ pid, old: punsOn(s, pid, cmd.from, cmd.to) })).filter((x) => x.old.length > 0);
  if (!with_.length) return null;
  const q =
    cmd.pids.length === 1
      ? oneMan(s, cmd, with_[0].pid, with_[0].old)
      : {
          title:
            (with_.length === 1 ? 'Έχει ήδη ποινή: ' : 'Έχουν ήδη ποινή: ') +
            with_.map((x) => shortName(pm.get(x.pid)!)).join(', '),
          opts: [{ key: 'fek' as const, title: 'Όπως το ΦΕΚ', sub: 'Η βαρύτερη αρχίζει τώρα, αλλιώς μετά.' }, KEEP],
        };
  const value = q.opts.some((o) => o.key === cmd.punOrder) ? (cmd.punOrder as PunOrder) : q.opts[0].key;
  return { ...q, value };
}
