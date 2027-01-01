// The state of the page of one θάλαμος: what is chosen, the mode «Άλλο κρεβάτι…» / «Φοριαμοί…» and the open question.
//
// Purpose: `useRoom` = the choices and what a press or a drop on a place does.
// Does NOT: draw (ui/) or decide the rule of a move (acts.ts). Nothing here is stored: each press runs one command.
// Owner layer: renderer/pages/rooms. Why: the drawing and the side column share it.
// In the view of one office below each command here becomes an order (`useReadOnly('order')`).
// Covering test: test/rooms-people.test.ts, test/rooms-orders.test.ts.
import { useEffect, useMemo, useState } from 'react';
import type { Command } from '../../../../core/commands/types';
import type { RoomPlan, WhoRef } from '../../../../core/model/roomPlan';
import { roomIndex, type SlotAt } from '../../../../core/rooms/roomIndex';
import { useNav, useReadOnly, useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { bedMove, lockGive, type Move } from './acts';

/** What the side column speaks about. */
export type Sel =
  | { t: 'who'; who: WhoRef }
  | { t: 'place'; item: string; slot: number }
  | { t: 'piece'; id: string }
  | null;
/** Waiting for a press on a bed or on φοριαμοί for this man. */
export type Mode = { t: 'bed' | 'lock'; who: WhoRef } | null;
export type Ask = { who: WhoRef; item: string; slot: number } | null;

export type Room = ReturnType<typeof useRoom>;

// «Βρες κρεβάτι» and «σε άλλον θάλαμο» open the page with the man already chosen.
function useStart(): { sel: Sel; mode: Mode } {
  const nav = useNav();
  const [start] = useState(() => {
    const who = nav.params.rmWho as WhoRef | undefined;
    const picked = nav.params.rmSel as WhoRef | undefined;
    const mode: Mode = who ? { t: nav.params.rmLock ? 'lock' : 'bed', who } : null;
    const sel: Sel = who || picked ? { t: 'who', who: (who ?? picked)! } : null;
    return { sel, mode };
  });
  useEffect(() => {
    if (nav.params.rmWho || nav.params.rmSel) nav.set({ rmWho: undefined, rmLock: undefined, rmSel: undefined });
  }, [nav]);
  return start;
}

export function useRoom(plan: RoomPlan) {
  const { state, run } = useStore();
  const ro = useReadOnly('order');
  const toast = useToast();
  const start = useStart();
  const [sel, setSel] = useState<Sel>(start.sel);
  const [mode, setMode] = useState<Mode>(ro ? null : start.mode);
  const [ask, setAsk] = useState<Ask>(null);
  const slots = useMemo(() => roomIndex(state).slots.filter((at) => at.plan.id === plan.id), [state, plan.id]);
  const slotOf = (item: string, slot: number): SlotAt | undefined =>
    slots.find((at) => at.item.id === item && at.i === slot);
  const choose = (next: Sel) => {
    setSel(next);
    setAsk(null);
    setMode(null);
  };
  const send = async (cmd: Command): Promise<boolean> => !ro && !!(await run(cmd));
  /** Runs what a move says; after a bed is given the man is the chosen one. */
  const act = async (move: Move, who: WhoRef, at: SlotAt) => {
    if (!move || ro) return;
    if ('why' in move) toast({ tone: 'warn', text: move.why });
    else if ('ask' in move) setAsk({ who, item: at.item.id, slot: at.i });
    else if ((await send(move.cmd)) && at.bed) choose({ t: 'who', who });
  };
  const place = (who: WhoRef, item: string, slot: number) => {
    const at = slotOf(item, slot);
    if (at) void act(at.bed ? bedMove(at, who) : lockGive(at, who), who, at);
  };
  const pressLock = (at: SlotAt, who: WhoRef) => {
    if (at.live.includes(who))
      void send({ t: 'giveLocker', who, on: false, plan: plan.id, item: at.item.id, slot: at.i });
    else void act(lockGive(at, who), who, at);
  };
  const press = (item: string, slot: number) => {
    const at = slotOf(item, slot);
    if (!at) return;
    if (mode) {
      if (mode.t === 'bed' && at.bed) void act(bedMove(at, mode.who), mode.who, at);
      if (mode.t === 'lock' && !at.bed) pressLock(at, mode.who);
      return;
    }
    setAsk(null);
    if (at.bed && at.live.length) setSel({ t: 'who', who: at.live[0] });
    else setSel({ t: 'place', item, slot });
  };
  return {
    sel,
    mode,
    ask,
    slotOf,
    choose,
    press,
    place,
    send,
    pick: (who: WhoRef) => choose({ t: 'who', who }),
    start: (t: 'bed' | 'lock', who: WhoRef) => {
      setSel({ t: 'who', who });
      setAsk(null);
      setMode({ t, who });
    },
    stop: () => setMode(null),
    closeAsk: () => setAsk(null),
    answer: async (cmd: Command, who: WhoRef) => {
      if (await send(cmd)) choose({ t: 'who', who });
    },
  };
}
