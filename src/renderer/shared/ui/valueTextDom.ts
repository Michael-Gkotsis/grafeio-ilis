// The DOM side of the field «text with values»: read the text, find and put the caret, find a chip.
// Purpose: `readText` turns the content of the editable box back into the stored text (a chip = its word), `caretOf` /
//   `setCaret` / `chipStart` move between a place in the DOM and a place in the stored text.
// Does NOT: decide anything (the rules are in `shared/lib/valueText.ts`), keep state or draw.
// Owner layer: renderer/shared/ui. Why: a browser edits the DOM by itself; the app only reads it after each input.
// Covering test: test/pc1b-value-text.test.ts (readText on plain nodes and in jsdom).
import { ZWSP } from '../lib/valueText';

/** What `readText` needs from a node, so a plain object can stand in for it in a test. */
export interface TextNode {
  nodeType: number;
  textContent: string | null;
  childNodes?: ArrayLike<TextNode>;
  getAttribute?: (name: string) => string | null;
}

const ELEMENT = 1;
const TEXT = 3;
const noZw = (s: string): string => s.split(ZWSP).join('');

/** The stored text of a node: text nodes as they are, a chip as its word, a line break as nothing. */
export function readText(node: TextNode): string {
  if (node.nodeType === TEXT) return noZw(node.textContent ?? '');
  const word = node.nodeType === ELEMENT ? node.getAttribute?.('data-w') : null;
  if (word) return word;
  return Array.from(node.childNodes ?? [], readText).join('');
}

/** The signature of the chips in the box, to compare with `chipSig` of the text: a chip never changes by itself. */
export const domChipSig = (root: HTMLElement): string =>
  Array.from(root.querySelectorAll('[data-w]'), (el) => `${el.getAttribute('data-w')}=${el.textContent}`).join('|');

/** The place of a DOM point as a place in the stored text. */
function textBefore(root: HTMLElement, node: Node, offset: number): number {
  const range = document.createRange();
  range.selectNodeContents(root);
  range.setEnd(node, offset);
  return readText(range.cloneContents() as unknown as TextNode).length;
}

/** The caret as a place in the stored text, or `null` when it is not inside the box. */
export function caretOf(root: HTMLElement): number | null {
  const sel = window.getSelection?.();
  if (!sel?.rangeCount || !sel.focusNode || !root.contains(sel.focusNode)) return null;
  return textBefore(root, sel.focusNode, sel.focusOffset);
}

/** Where a chip starts in the stored text. */
export const chipStart = (root: HTMLElement, chip: HTMLElement): number => {
  const at = Array.prototype.indexOf.call(chip.parentNode?.childNodes ?? [], chip);
  return chip.parentNode ? textBefore(root, chip.parentNode, at) : 0;
};

/** The index inside a raw text node for `visible` letters not counting zero-width spaces. */
function rawIndex(raw: string, visible: number): number {
  let seen = 0;
  for (let i = 0; i < raw.length; i++) {
    if (seen === visible) return i;
    if (raw[i] !== ZWSP) seen++;
  }
  return raw.length;
}

/** Puts the caret at place `offset` of the stored text (end of the box when it is past the end). */
export function setCaret(root: HTMLElement, offset: number): void {
  const sel = window.getSelection?.();
  if (!sel) return;
  const range = document.createRange();
  let left = offset;
  let done = false;
  for (const child of Array.from(root.childNodes)) {
    const size = readText(child as unknown as TextNode).length;
    if (child.nodeType === TEXT && left <= size) {
      range.setStart(child, rawIndex(child.textContent ?? '', left));
      range.collapse(true);
      done = true;
      break;
    }
    left -= size;
  }
  if (!done) {
    range.selectNodeContents(root);
    range.collapse(false);
  }
  sel.removeAllRanges();
  sel.addRange(range);
}
