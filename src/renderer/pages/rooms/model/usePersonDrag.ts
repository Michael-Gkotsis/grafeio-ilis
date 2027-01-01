// Drag of a person with the mouse: from a list or from his name on a bed, onto a bed or a φοριαμός.
//
// Purpose: `usePersonDrag` = `start` on pointer down, the label that follows the mouse (`ghost`) and the frame of the
//   place under it.
// Does NOT: run a command (`onDrop` does) or keep React state: a move draws nothing, it sets two CSS variables and one
//   class, so a hover never draws the pieces again.
// Owner layer: renderer/pages/rooms. Why: pointer events like the drawing tool; no HTML5 drag.
// Covering test: test/rooms-people.test.ts.
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import type { WhoRef } from '../../../../core/model/roomPlan';

/** A movement under this is a press, not a drag (screen px). */
const THRESHOLD = 4;

export interface Target {
  item: string;
  slot: number;
}

// The place under the pointer, unless it cannot take a man.
function placeAt(el: EventTarget | null): { el: Element; to: Target } | null {
  const place = (el as Element | null)?.closest?.('[data-plan-place]');
  const item = place?.closest('[data-plan-item]')?.getAttribute('data-plan-item');
  if (!place || !item || place.hasAttribute('data-no-drop')) return null;
  return { el: place, to: { item, slot: Number(place.getAttribute('data-plan-place')) } };
}

export function usePersonDrag(onDrop: (who: WhoRef, to: Target) => void) {
  const ghost = useRef<HTMLDivElement>(null);
  const end = useRef<(() => void) | null>(null);
  const moved = useRef(false);
  const drop = useRef(onDrop);
  drop.current = onDrop;
  useEffect(() => () => end.current?.(), []);

  const start = (e: ReactPointerEvent, who: WhoRef, name: string) => {
    moved.current = false;
    if (e.button !== 0) return;
    end.current?.();
    e.preventDefault();
    const from = { x: e.clientX, y: e.clientY };
    let over: ReturnType<typeof placeAt> = null;
    const light = (next: ReturnType<typeof placeAt>) => {
      over?.el.classList.remove('is-drop');
      next?.el.classList.add('is-drop');
      over = next;
    };
    const move = (ev: PointerEvent) => {
      const box = ghost.current;
      if (!box || (!moved.current && Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < THRESHOLD)) return;
      moved.current = true;
      box.hidden = false;
      box.textContent = name;
      box.style.setProperty('--x', `${ev.clientX}px`);
      box.style.setProperty('--y', `${ev.clientY}px`);
      light(placeAt(ev.target));
    };
    const stop = (done: boolean) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', esc, true);
      const to = over?.to;
      light(null);
      if (ghost.current) ghost.current.hidden = true;
      end.current = null;
      // why: the click of this press comes right after; a later press by key must count
      setTimeout(() => {
        moved.current = false;
      });
      if (done && moved.current && to) drop.current(who, to);
    };
    const up = (ev: PointerEvent) => {
      if (moved.current) light(placeAt(ev.target));
      stop(true);
    };
    const cancel = () => stop(false);
    const esc = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      ev.stopPropagation();
      stop(false);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', esc, true);
    end.current = () => stop(false);
  };
  return { ghost, start, dragged: () => moved.current };
}
