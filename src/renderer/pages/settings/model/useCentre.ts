// State of the card «Λειτουργεί και ως Κέντρο»: the presses that run commands, and «Φέρε κι άλλους…».
//
// Purpose: `useCentre` gives the card its rows and the actions; each press runs ONE command (`setSettings` or `editBlock`).
// Does NOT: draw anything (ui/sections/CentreCard.tsx) or know a duty rule (model/centreView.ts holds the pure parts).
// Owner layer: renderer/pages/settings.
// Why: PD.2a (Michael 15/12, mockup A26). «Φέρε κι άλλους…» reads a file through `pickRoster` and imports the NEW men with
//   `applyRoster(…, guest)`, which never changes an organic soldier and never links the file.
// Covering test: test/pd2a-card.test.ts.
import { useMemo } from 'react';
import { splitOf } from '../../../../core/esso/guestSplit';
import { readGuests } from '../../../../core/esso/guests';
import type { GuestEsso } from '../../../../core/model/documents';
import { useStore } from '../../../shared/model';
import { apartCmd, centreCmd, guestsCmd, nextGuest, ownCmd, seriesOptions, shareCmd, shareRows } from './centreView';
import { useGuestPick } from './useGuestPick';

/** Everything `CentreCard` reads and calls. */
export function useCentre() {
  const { state, run, today } = useStore();
  const st = state.settings;
  const guests = useMemo(() => readGuests(st.guests), [st.guests]);
  const file = useGuestPick(guests);
  const rows = useMemo(() => (st.centreToo ? shareRows(state, today) : []), [state, today, st.centreToo]);
  const save = (list: GuestEsso[], text: string) => run(guestsCmd(list, text), false);
  // the first press of the switch also opens the first box, so «ΕΣΣΟ που έρχεται» is never an empty promise
  const setOn = async (on: boolean) => {
    if (!on) return void (await run(centreCmd(false), false));
    const first = !guests.length ? nextGuest(state, today) : null;
    await run(
      first
        ? { t: 'setSettings', settings: { centreToo: true, guests: [first] }, text: 'Λειτουργεί και ως Κέντρο: ναι' }
        : centreCmd(true),
      false,
    );
  };
  const change = (i: number, patch: Partial<GuestEsso>) =>
    save(
      guests.map((g, j) => (j === i ? { ...g, ...patch } : g)),
      'ΕΣΣΟ που έρχεται',
    );
  const setSeries = (i: number, key: string) => {
    const e = seriesOptions(state, today, guests[i]).find((o) => o.key === key)?.esso;
    // the two lists of men (`own`, `stay`) are about the old series, so they do not follow the box to another one
    if (e) change(i, { s: e.s, y: e.y, own: undefined, stay: undefined });
  };
  const setTo = (i: number, to: string) => {
    const { to: _old, ...rest } = guests[i];
    return save(
      guests.map((g, j) => (j === i ? { ...rest, ...(to ? { to } : {}) } : g)),
      'ΕΣΣΟ που έρχεται: ως ' + (to || 'χωρίς λήξη'),
    );
  };
  const setOwn = (i: number, ids: readonly number[]) => run(ownCmd(guests, i, ids), false);
  const add = () => {
    const g = nextGuest(state, today);
    return g ? save([...guests, g], 'Και δεύτερη ΕΣΣΟ') : undefined;
  };
  const remove = (i: number) =>
    save(
      guests.filter((_, j) => j !== i),
      'Βγήκε η ΕΣΣΟ που έρχεται',
    );
  const share = (id: string, on: boolean) => {
    const c = shareCmd(state, id, on);
    return c ? run(c, false) : undefined;
  };
  // the switch of the two papers shows only while a guest soldier is in the strength
  const hasGuests = useMemo(() => !!splitOf(state), [state]);
  const setApart = (on: boolean) => run(apartCmd(on), false);
  return {
    state,
    today,
    on: !!st.centreToo,
    apart: !!st.essoApart,
    hasGuests,
    setApart,
    guests,
    rows,
    ...file,
    setOn,
    setSeries,
    change,
    setTo,
    setOwn,
    add,
    remove,
    share,
  };
}

export type CentreModel = ReturnType<typeof useCentre>;
