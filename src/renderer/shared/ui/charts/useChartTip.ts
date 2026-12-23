// Hover and focus tooltip of a chart, and the props that make a mark pickable.
// Purpose: `useMarks(onPick)` gives the frame ref, the tooltip state and `mark(...)`, the props of one mark: tooltip on
//   hover and on focus, `onPick` on click and Enter or Space.
// Does NOT: draw the tooltip (ChartTip) or know what a mark means.
// Owner layer: renderer/shared/ui/charts. Why: the tooltip sits inside the chart frame (position: absolute), not in a
//   portal, so it prints with the frame, cannot be cut by a dialog and needs no float helper (useFloat opens lists under
//   a field; a tooltip follows the pointer).
// Covering test: test/charts-render.test.tsx.
import {
  useCallback,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
  type SVGProps,
} from 'react';
import type { Slot } from './model/series';

/** What a press on a mark tells the caller (for «πάτα τον αριθμό για να δεις τα άτομα»). */
export interface PickInfo {
  /** Category label of the mark (a day, a week, a service…). */
  category: string;
  /** Index of the category. */
  index: number;
  /** Key of the series, when the chart has series. */
  seriesKey?: string;
  value: number | null;
}

/** The words of a tooltip: a title and rows, each with the colour slot of its series when it has one. */
export interface TipContent {
  title: string;
  rows?: { text: string; slot?: Slot }[];
}

/** Where the tooltip is, in px inside the frame, and on which side of the pointer. */
export interface TipState extends TipContent {
  x: number;
  y: number;
  flip: boolean;
}

/** The props `mark` gives to a SVG group or rect. */
export type MarkProps = Pick<
  SVGProps<SVGGElement>,
  'tabIndex' | 'role' | 'aria-label' | 'onMouseMove' | 'onMouseLeave' | 'onFocus' | 'onBlur' | 'onClick' | 'onKeyDown'
>;

/** Result of `useMarks`. */
export interface Marks {
  /** Goes on the `position: relative` box around the SVG. */
  ref: RefObject<HTMLDivElement>;
  tip: TipState | null;
  /** Shows a tooltip at a pointer or element position (px of the viewport). */
  showAt: (clientX: number, clientY: number, content: TipContent) => void;
  hide: () => void;
  /** Props of one mark; `label` is its text for screen readers (same words as the tooltip). */
  mark: (content: TipContent, label: string, info: PickInfo, pickable?: boolean) => MarkProps;
}

/** @param onPick - called with the mark's info on click, Enter and Space; marks are plain (role img) without it */
export function useMarks(onPick?: (info: PickInfo) => void): Marks {
  const ref = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<TipState | null>(null);
  const hide = useCallback(() => setTip(null), []);
  const showAt = useCallback((clientX: number, clientY: number, content: TipContent) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const x = clientX - box.left;
    setTip({ ...content, x, y: clientY - box.top, flip: x > box.width / 2 });
  }, []);
  const mark = useCallback(
    (content: TipContent, label: string, info: PickInfo, pickable = true): MarkProps => ({
      tabIndex: 0,
      role: onPick && pickable ? 'button' : 'img',
      'aria-label': label,
      onMouseMove: (e: MouseEvent) => showAt(e.clientX, e.clientY, content),
      onMouseLeave: hide,
      onFocus: (e) => {
        const b = e.currentTarget.getBoundingClientRect();
        showAt(b.left + b.width / 2, b.top, content);
      },
      onBlur: hide,
      onClick: () => pickable && onPick?.(info),
      onKeyDown: (e: KeyboardEvent) => {
        if (pickable && onPick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onPick(info);
        }
      },
    }),
    [onPick, showAt, hide],
  );
  return { ref, tip, showAt, hide, mark };
}
