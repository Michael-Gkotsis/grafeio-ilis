// The state of the field «text with values»: the editable box, the list after «{{» and the menu of a chip.
// Purpose: `useValueText` keeps the box in step with the stored text (chips are drawn again only when the text or a
//   value changes, so the caret never jumps while a person types), opens the list, moves in it and puts the word.
// Does NOT: draw (ValueText.tsx), know the words' rules (`shared/lib/valueText.ts`) or save the text (`onChange` does).
// Owner layer: renderer/shared/ui. Why: a contenteditable box is not controlled by React; the DOM is only rewritten when
//   it no longer matches the stored text, and the caret place goes through the stored text («pending»).
// Covering test: test/pc1b-value-text.test.ts.
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
} from 'react';
import type { TextWord } from '../../../core/forms/textWords';
import {
  chipSig,
  editorHtml,
  filterWords,
  groupWords,
  insertAt,
  queryAt,
  replaceRange,
  splitText,
  type Edited,
  type WordGroupRows,
} from '../lib/valueText';
import { caretOf, chipStart, domChipSig, readText, setCaret, type TextNode } from './valueTextDom';

/** What opened the list: letters typed after «{{», the button, or «Άλλη τιμή…» of a chip (`start`…`end` is replaced). */
export type ListMode =
  | { kind: 'query'; start: number; query: string }
  | { kind: 'manual'; at: number }
  | { kind: 'replace'; start: number; end: number };

/** The chip a menu is open for. */
export interface ChipPick {
  el: HTMLElement;
  start: number;
  w: string;
}

/** Inputs of the hook. */
export interface ValueTextArgs {
  value: string;
  onChange: (text: string) => void;
  sample: (word: string) => string;
  words: readonly TextWord[];
}

/** Keeps the DOM of the box equal to `value`; returns the box ref, the first html (for the server) and `commit`. */
function useBox(
  value: string,
  sample: (w: string) => string,
  onChange: (t: string) => void,
  words: readonly TextWord[],
) {
  const ref = useRef<HTMLDivElement>(null);
  const pending = useRef<number | null>(null);
  const first = useRef(editorHtml(value, sample, words));
  const sig = chipSig(value, sample, words);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || (readText(el) === value && domChipSig(el) === sig && pending.current === null)) return;
    const caret = pending.current ?? (document.activeElement === el ? caretOf(el) : null);
    el.innerHTML = editorHtml(value, sample, words);
    if (caret !== null) {
      if (pending.current !== null) el.focus();
      setCaret(el, caret);
    }
    pending.current = null;
  }, [value, sig]);
  const commit = (edit: Edited) => {
    pending.current = edit.text === value ? null : edit.caret;
    onChange(edit.text);
    if (edit.text === value) ref.current?.focus();
  };
  return { ref, first: first.current, commit };
}

/** The word under or next to the caret, with its chip, for Alt+↓. */
function chipAtCaret(el: HTMLElement, all: readonly TextWord[]): ChipPick | null {
  const text = readText(el);
  const caret = caretOf(el);
  const words = splitText(text, all).filter((s) => s.kind === 'word');
  const at = words.findIndex((s) => s.kind === 'word' && (s.at + s.w.length === caret || s.at === caret));
  const chip = el.querySelectorAll<HTMLElement>('[data-w]')[at];
  const hit = words[at];
  return hit && hit.kind === 'word' && chip ? { el: chip, start: hit.at, w: hit.w } : null;
}

/** The change of putting word `w` in the way `mode` says. */
function editFor(text: string, caret: number | null, mode: ListMode, w: string): Edited {
  if (mode.kind === 'replace') return replaceRange(text, mode.start, mode.end, w);
  if (mode.kind === 'manual') return replaceRange(text, mode.at, mode.at, w);
  return caret === null
    ? replaceRange(text, mode.start, mode.start + 2 + mode.query.length, w)
    : insertAt(text, caret, w);
}

type Box = ReturnType<typeof useBox>;

/** The open list: what opened it, the active row, the words found, and the way to close or refresh it. */
function useListState(box: Box, words: readonly TextWord[]) {
  const dismissed = useRef<number | null>(null);
  const [mode, setMode] = useState<ListMode | null>(null);
  const [act, setAct] = useState(0);
  const flat = useMemo(
    () => groupWords(filterWords(mode?.kind === 'query' ? mode.query : '', words)).flatMap((g) => g.words),
    [mode, words],
  );
  const groups: WordGroupRows[] = useMemo(() => groupWords(flat), [flat]);
  const cur = Math.min(act, Math.max(flat.length - 1, 0));
  /** Opens, moves or closes the «{{query» list after the text or the caret changed. */
  const sync = () => {
    const node = box.ref.current;
    const caret = node ? caretOf(node) : null;
    const q = node && caret !== null ? queryAt(readText(node), caret) : null;
    if (!q) {
      dismissed.current = null;
      setMode((m) => (m?.kind === 'query' ? null : m));
      return;
    }
    if (q.start === dismissed.current) return;
    if (mode?.kind !== 'query' || mode.query !== q.query) setAct(0);
    setMode({ kind: 'query', ...q });
  };
  return { dismissed, mode, setMode, setAct, flat, groups, cur, sync };
}

/** Everything the field draws and every handler it needs. */
export function useValueText({ value, onChange, sample, words }: ValueTextArgs) {
  const box = useBox(value, sample, onChange, words);
  const list = useListState(box, words);
  const { mode, setMode, setAct, flat, cur, dismissed, sync } = list;
  const [chip, setChip] = useState<ChipPick | null>(null);
  const el = () => box.ref.current;
  const close = () => {
    setMode(null);
    setChip(null);
  };
  const put = (w: string) => {
    const node = el();
    if (!node || !mode) return;
    dismissed.current = null;
    close();
    box.commit(editFor(readText(node), caretOf(node), mode, w));
  };
  const openManual = () => {
    const node = el();
    if (!node) return;
    const at = caretOf(node) ?? readText(node).length;
    node.focus();
    setChip(null);
    setAct(0);
    setMode({ kind: 'manual', at });
  };
  const listKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp')
      setAct((cur + (e.key === 'ArrowDown' ? 1 : -1) + flat.length) % (flat.length || 1));
    else if (e.key === 'Enter') flat[cur] && put(flat[cur].w);
    else if (e.key === 'Escape') {
      if (mode?.kind === 'query') dismissed.current = mode.start;
      close();
    } else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (mode) return listKey(e);
    if (e.key === 'Enter') e.preventDefault();
    const node = el();
    const hit = e.altKey && e.key === 'ArrowDown' && node ? chipAtCaret(node, words) : null;
    if (hit) {
      e.preventDefault();
      setChip(hit);
    }
  };
  return {
    ...chipParts({ box, chip, setChip, setMode, setAct, sync }),
    ref: box.ref as RefObject<HTMLDivElement>,
    first: box.first,
    open: mode !== null,
    flat,
    groups: list.groups,
    act: cur,
    setAct,
    query: mode?.kind === 'query' ? mode.query : '',
    put,
    openManual,
    closeAll: close,
    handlers: { onKeyDown, onBlur: () => setMode(null), ...inputHandlers(box, onChange, sync, setChip, setMode) },
  };
}

/** The handlers of the box that read what the browser did: typing, paste, clicks and caret keys. */
function inputHandlers(
  box: Box,
  onChange: (t: string) => void,
  sync: () => void,
  setChip: (c: ChipPick | null) => void,
  setMode: (m: ListMode | null) => void,
) {
  const onInput = (e: FormEvent) => {
    onChange(readText(e.currentTarget as unknown as TextNode));
    sync();
  };
  const onClick = (e: MouseEvent) => {
    const node = box.ref.current;
    const hit = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-w]') : null;
    if (node && hit) {
      setMode(null);
      setChip({ el: hit, start: chipStart(node, hit), w: hit.dataset.w ?? '' });
    } else sync();
  };
  const onPaste = (e: ClipboardEvent) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain').replace(/[\r\n]+/g, ' ');
    if (text) document.execCommand('insertText', false, text);
  };
  const onKeyUp = (e: KeyboardEvent) => ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) && sync();
  return { onInput, onClick, onPaste, onKeyUp };
}

/** What the menu of a chip does: put another form, take the word out, or pick another word from the list. */
function chipParts(p: {
  box: Box;
  chip: ChipPick | null;
  setChip: (c: ChipPick | null) => void;
  setMode: (m: ListMode | null) => void;
  setAct: (n: number) => void;
  sync: () => void;
}) {
  const { box, chip, setChip, setMode, setAct } = p;
  const chipEdit = (w: string) => {
    const node = box.ref.current;
    if (!node || !chip) return;
    setChip(null);
    box.commit(replaceRange(readText(node), chip.start, chip.start + chip.w.length, w));
  };
  const chipOther = () => {
    if (!chip) return;
    setMode({ kind: 'replace', start: chip.start, end: chip.start + chip.w.length });
    setChip(null);
    setAct(0);
    box.ref.current?.focus();
  };
  return { chip, chipEdit, chipOther };
}
