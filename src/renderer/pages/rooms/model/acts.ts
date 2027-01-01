// What a press or a drop on a place does: a command, a question, or a refusal.
//
// Purpose: `bedMove` (a man to a bed), `lockGive` (a man to a door), `askAnswers` (the choices of a taken or kept bed)
//   and `freeByRoom` (the other θάλαμοι with free places).
// Does NOT: run a command (useRoom.ts).
// Owner layer: renderer/pages/rooms (pure). Why: drag, press and the mode «Άλλο κρεβάτι…» follow one rule.
// @decision Michael 1/1/2027: a taken bed asks in the side column (swap, out, cancel), never in a window.
// Covering test: test/rooms-people.test.ts.
import type { Command } from '../../../../core/commands/types';
import type { WhoRef } from '../../../../core/model/roomPlan';
import type { AppState } from '../../../../core/model/state';
import { refOf, whoName } from '../../../../core/rooms/places';
import { cadrePlans, planName, soldierPlans } from '../../../../core/rooms/plans';
import { roomIndex, type SlotAt } from '../../../../core/rooms/roomIndex';
import { BOTH, type Kinds } from './kinds';
import { bedName } from './people';

/** null = nothing to do. */
export type Move = { cmd: Command } | { ask: true } | { why: string } | null;

const stateOf = (at: SlotAt) => at.item.slots![at.i].st;

/** A man to a bed. */
export function bedMove(at: SlotAt, who: WhoRef): Move {
  if (at.live[0] === who) return null;
  if (at.plan.kind === 'c' && who.startsWith('p:'))
    return { why: 'Στρατιώτης δεν παίρνει κρεβάτι σε θάλαμο στελεχών.' };
  if (stateOf(at) === 'off') return { why: 'Το κρεβάτι είναι χαλασμένο.' };
  if (stateOf(at) === 'hold' || at.live.length) return { ask: true };
  return { cmd: { t: 'giveBed', who, ...refOf(at) } };
}

/** A man on a door, next to whoever is there. */
export function lockGive(at: SlotAt, who: WhoRef): Move {
  if (at.live.includes(who)) return null;
  if (stateOf(at))
    return { why: stateOf(at) === 'off' ? 'Ο φοριαμός είναι χαλασμένος.' : 'Ο φοριαμός είναι κρατημένος.' };
  return { cmd: { t: 'giveLocker', who, on: true, ...refOf(at) } };
}

/** One answer of the question, with the command it runs. */
export interface Answer {
  label: string;
  note?: string;
  cmd: Command;
}

/** The question of a bed that is taken or kept, and its answers («Άκυρο» is the screen's). */
export function askAnswers(s: AppState, at: SlotAt, who: WhoRef): { text: string; answers: Answer[] } {
  const give = (mode: 'swap' | 'out'): Command => ({ t: 'giveBed', who, mode, ...refOf(at) });
  const other = at.live[0];
  if (!other) {
    const text = `Το ${bedName(at)} είναι κρατημένο για ${at.item.slots![at.i].txt ?? ''}.`;
    return { text, answers: [{ label: 'Βάλ\u2019 τον', cmd: give('out') }] };
  }
  const old = roomIndex(s).bedOf.get(who);
  const name = whoName(s, other);
  const swap: Answer[] = old
    ? [
        {
          label: 'Αλλαγή μεταξύ τους',
          note: `${whoName(s, who)}: ${bedName(at)} · ${name}: ${bedName(old)}`,
          cmd: give('swap'),
        },
      ]
    : [];
  const out = { label: `Βγάλε τον ${name}`, note: 'Μένει χωρίς κρεβάτι', cmd: give('out') };
  return { text: `Στο ${bedName(at)} είναι ο ${name}.`, answers: [...swap, out] };
}

/** A θάλαμος with free places: a soldiers' room, or the plan `id` of στελέχη. */
export interface FreeRoom {
  room?: number;
  id?: string;
  name: string;
  free: number;
}

/**
 * The other θάλαμοι with free beds (or free doors) and how many, for «σε άλλον θάλαμο».
 * @param kinds - whose θάλαμοι may be offered (a soldier's bed is only in a soldiers' one)
 */
export function freeByRoom(s: AppState, here: string, bed: boolean, kinds: Kinds = BOTH): FreeRoom[] {
  const { slots } = roomIndex(s);
  const plans = [...(kinds.s ? soldierPlans(s) : []), ...(kinds.c ? cadrePlans(s) : [])];
  return plans.flatMap((plan) => {
    if (plan.id === here) return [];
    const free = slots.filter(
      (at) => at.plan.id === plan.id && at.bed === bed && !stateOf(at) && !at.live.length,
    ).length;
    if (!free) return [];
    return [{ ...(plan.kind === 's' ? { room: plan.room } : { id: plan.id }), name: planName(s, plan), free }];
  });
}
