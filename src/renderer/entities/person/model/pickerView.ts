// State and derived lists of the person picker.
// Purpose: `usePersonPicker` holds the typed text, the open/selected state, the filtered rows and the pick action.
// Does NOT: render anything or know the markup (ui/PersonPicker.tsx does).
// Owner layer: renderer/entities/person. Why: view logic lives in `model/`, the component only draws.
// Covering test: test/screens-main.test.ts (pickers in dialogs), test/ux-names.test.ts (search by Greek/Latin text).
import type { AppState } from '../../../../shared/domain';
import { useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { Person, RoomsIn } from '../../../../shared/domain';
import { useFloat } from '../../../shared/ui';
import { useStore } from '../../../shared/model/store';
import { roomChips } from './rooms';
import { searchPeople } from './search';

/** A row of the list: the person and the reason they cannot be chosen (`null`: free). */
export interface PickerRow {
  p: Person;
  na: string | null | undefined;
}

/** What the picker needs from its props (the single/multiple split is resolved by the component). */
export interface PickerInput {
  multiple: boolean;
  /** The ids already chosen (multiple mode only). */
  chosen: number[];
  /** Another list than the soldiers (guard duties, ΕΠΟΠ/ΟΒΑ cadre with duties). */
  people?: Person[];
  unavailable?: (p: Person) => string | null | undefined;
  /**
   * Many people in a hurry (P-120, P-221): room chips, the text stays after a pick, Enter adds only when ONE name
   * matches (or after an arrow key), and the list closes after a pick. Multiple mode only.
   */
  bulk?: boolean;
  onText?: (text: string) => void;
  onBlocked?: (p: Person, why: string) => void;
  /** Called with the picked id in single mode. */
  onPickOne: (id: number) => void;
  /** Called with the new list in multiple mode. */
  onPickMany: (ids: number[]) => void;
}

/**
 * Bulk mode: a row looks chosen only when Enter would take it (one name matches, or the user moved to a row with an
 * arrow). `many` is the number of names that match while none is chosen; 0 = no line about it.
 */
function markOf(bulk: boolean, found: number, moved: boolean, text: string) {
  const marked = !bulk || found === 1 || moved;
  return { marked, many: !marked && text.trim() && found > 1 ? found : 0 };
}

// Only a new text is news for the caller.
function useTellText(text: string, onText: PickerInput['onText']) {
  useEffect(() => {
    onText?.(text);
  }, [text]);
}

/** Everything the markup reads. */
export function usePersonPicker(input: PickerInput) {
  const { multiple, chosen, people, unavailable, bulk, onBlocked, onText, onPickOne, onPickMany } = input;
  const { state, today } = useStore();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(0);
  // bulk: an arrow key says «this row, I mean it»; typing resets it
  const [moved, setMoved] = useState(false);
  const dq = useDeferredValue(q);
  useTellText(q, onText);
  const all: Person[] = people || state.people;
  const pm = useMemo(() => new Map(all.map((p) => [p.id, p])), [all]);
  const items = usePickerRows(all, dq, chosen, unavailable, state.settings, state.ownFields);
  useEffect(() => {
    const i = items.findIndex((x) => !x.na);
    setSel(i < 0 ? 0 : i);
    setMoved(false);
  }, [items]);
  const box = useRef<HTMLInputElement>(null);
  const pos = useFloat(box, open, 420);
  const list = useRef<HTMLUListElement>(null);
  // With the arrows the selection stays inside the scrolling list.
  useEffect(() => {
    list.current?.querySelectorAll('[role=option]')[sel]?.scrollIntoView?.({ block: 'nearest' });
  }, [sel]);
  const pick = (i: number) => {
    const x = items[i];
    if (!x) return;
    if (x.na) {
      if (onBlocked) {
        setOpen(false);
        setQ('');
        onBlocked(x.p, x.na);
      }
      return;
    }
    if (multiple) {
      onPickMany([...chosen, x.p.id]);
      // bulk: the text stays for the next namesake and the list closes, so it never covers «Συνέχεια»
      if (bulk) setOpen(false);
      else setQ('');
    } else {
      setOpen(false);
      setQ('');
      onPickOne(x.p.id);
    }
  };
  const rooms = useRoomChips(bulk && multiple, all, dq, chosen, unavailable, state.settings);
  /** A whole room at once: the text goes, because the room chip used it up. */
  const pickRoom = (ids: number[]) => {
    onPickMany([...chosen, ...ids]);
    setQ('');
    setOpen(false);
  };
  const { marked, many } = markOf(!!bulk, items.length, moved, dq);
  const enter = () => (marked ? pick(sel) : undefined);
  return {
    state,
    today,
    q,
    setQ,
    open,
    setOpen,
    sel,
    setSel,
    pm,
    items,
    box,
    pos,
    list,
    pick,
    rooms,
    pickRoom,
    enter,
    marked,
    many,
    setMoved,
  };
}

/**
 * The keys of the search box: arrows move (and in bulk mode say «this row, I mean it»), Enter picks (in bulk mode only
 * when one name matches or after an arrow), Escape closes the list, Backspace on an empty box takes the last chip back.
 * @param chosen - the chosen ids in multiple mode, else null
 * @param onChange - multiple mode: gets the list without the last one
 */
export function pickerKeys(
  v: ReturnType<typeof usePersonPicker>,
  chosen: number[] | null,
  onChange: ((ids: number[]) => void) | undefined,
) {
  return (e: KeyboardEvent<HTMLInputElement>) => {
    const { q, open, setOpen, setSel, items } = v;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      v.setMoved(true);
      // the first arrow only says «this one»: the first free row
      if (v.marked) setSel((i) => Math.min(items.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      v.setMoved(true);
      if (v.marked) setSel((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      v.enter();
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === 'Backspace' && !q && chosen?.length) {
      onChange?.(chosen.slice(0, -1));
    }
  };
}

// The room chips of the bulk mode, worked out again only when the text, the choice or the list changes.
function useRoomChips(
  on: boolean | undefined,
  all: Person[],
  text: string,
  chosen: number[],
  unavailable: PickerInput['unavailable'],
  st: RoomsIn,
) {
  return useMemo(
    () => (on ? roomChips(all, text, chosen, unavailable, st) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [on, text, chosen.join(','), unavailable, all, st],
  );
}

// Everyone who matches, not only the first 8 (@decision Michael 17/10: «να τους βγάζεις όλους στο search»); the
// list scrolls. Cadre members (when the list has any) come last, in their own group.
function usePickerRows(
  all: Person[],
  text: string,
  chosen: number[],
  unavailable: PickerInput['unavailable'],
  st: RoomsIn,
  own: AppState['ownFields'],
) {
  return useMemo(() => {
    const l: PickerRow[] = searchPeople(all, text, st, own)
      .filter((p) => !chosen.includes(p.id))
      .map((p) => ({ p, na: unavailable ? unavailable(p) : null }));
    return l.some((x) => x.p.cid) ? [...l.filter((x) => !x.p.cid), ...l.filter((x) => x.p.cid)] : l;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, chosen.join(','), unavailable, all, own]);
}
