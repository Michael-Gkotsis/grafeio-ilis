// Tooltips for `data-tip`.
// Purpose: one shared element for the whole app, `position: fixed`, so it is never clipped by cards, tables or dialogs
//   and never leaves the screen. `data-tip-side="right"` puts it right of the element, `"left"` right-aligns it.
//   PE.5: a field label with `data-ftip` (shared/lib/fieldTips.ts `tipProps`) shows its tip the same way, on hover, or with F1
//   while the focus is in its field (`fieldKey`), and Esc closes it.
// Does NOT: show on touch devices (no hover) or for elements without `data-tip` / `data-ftip`; show a `data-ftip` while the
//   root has `data-tips="off"`; add a listener per field (the same document listeners serve every label).
// Owner layer: renderer/shared/ui. Why: one listener set for all screens instead of one tooltip per component.
// Covering test: test/ux-names.test.ts (data-tip texts), test/pe5-tips.test.ts (F1, Esc, modes).

const SEL = '[data-tip],[data-ftip]';

/** The tip text of an element, or null (a field tip is off when the root says `data-tips="off"`). */
function textOf(el: Element): string | null {
  const field = el.getAttribute('data-ftip');
  if (field != null) return document.documentElement.getAttribute('data-tips') === 'off' ? null : field;
  return el.getAttribute('data-tip');
}

/** The label with a tip of the field that holds the focus: by `for`, else the label that is a direct child of the nearest `.field`. */
function labelOf(el: Element | null): Element | null {
  if (!el) return null;
  if (el.id) {
    const byFor = document.querySelector('label[data-ftip][for="' + el.id.replace(/["\\]/g, '\\$&') + '"]');
    if (byFor) return byFor;
  }
  return el.closest('.field')?.querySelector(':scope > [data-ftip]') ?? null;
}

/** Puts `text` in the tip box and the box next to `el`: below it (above when there is no room), or at its right or left edge by `data-tip-side`. */
function position(tip: HTMLElement, el: Element, text: string): void {
  const side = el.getAttribute('data-tip-side');
  tip.textContent = text;
  tip.classList.toggle('tip--line', side === 'right');
  const r = el.getBoundingClientRect(),
    vw = document.documentElement.clientWidth,
    vh = window.innerHeight;
  const w = tip.offsetWidth,
    h = tip.offsetHeight;
  let x: number, y: number;
  if (side === 'right') {
    x = r.right + 10;
    y = r.top + r.height / 2 - h / 2;
  } else {
    x = side === 'left' ? r.right - w : r.left + r.width / 2 - w / 2;
    y = r.bottom + 6;
    if (y + h > vh - 8 && r.top - h - 6 > 8) y = r.top - h - 6;
  }
  tip.style.left = Math.round(Math.max(8, Math.min(x, vw - w - 8))) + 'px';
  tip.style.top = Math.round(Math.max(8, Math.min(y, vh - h - 8))) + 'px';
}

/** Installs the document-level listeners once; does nothing when the device has no hover. */
export function installTips() {
  if (!window.matchMedia('(hover:hover)').matches) return;
  const tip = document.createElement('div');
  tip.className = 'tip';
  tip.setAttribute('role', 'tooltip');
  tip.setAttribute('aria-hidden', 'true');
  document.body.appendChild(tip);
  let cur: Element | null = null,
    timer = 0,
    fieldOn = false, // a field tip is on the screen: Esc closes it and the dialog stays
    pinned = false; // it was opened by F1: the next F1 goes on to the guide
  const hide = () => {
    clearTimeout(timer);
    cur = null;
    fieldOn = pinned = false;
    tip.classList.remove('is-on');
  };
  const place = (el: Element) => {
    const text = textOf(el);
    if (!text || !el.isConnected) return hide();
    position(tip, el, text);
    fieldOn = el.hasAttribute('data-ftip');
    tip.classList.add('is-on');
  };
  /**
   * F1 and Esc for a field tip. Returns true when the key was used (the guide and the dialog must not see it).
   * @decision Michael 15/12, mockup C20: F1 in a field that has a tip shows the tip; F1 again while it is open, or F1 in a
   *   field with no tip, opens the guide as before; Shift+F1 stays the legend; with the help «Κλειστή» F1 is the guide.
   */
  const fieldKey = (e: KeyboardEvent): boolean => {
    if (e.key === 'Escape' && fieldOn) {
      hide();
      e.stopPropagation(); // the dialog under the tip stays open
      e.preventDefault();
      return true;
    }
    if (e.key !== 'F1' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || pinned) return false;
    const label = labelOf(document.activeElement);
    if (!label || !textOf(label)) return false;
    hide();
    cur = label;
    place(label);
    pinned = true;
    e.stopPropagation(); // shortcuts.ts must not open the guide
    e.preventDefault();
    return true;
  };
  const arm = (el: Element) => {
    hide();
    cur = el;
    timer = window.setTimeout(() => cur === el && place(el), 400);
  };
  document.addEventListener('pointerover', (e) => {
    const el = (e.target as Element).closest && (e.target as Element).closest(SEL);
    if (el === cur) return;
    if (!el || e.pointerType === 'touch' || !textOf(el)) return hide();
    arm(el);
  });
  document.addEventListener('pointerout', (e) => {
    if (cur && !(e.relatedTarget instanceof Node && cur.contains(e.relatedTarget))) hide();
  });
  document.addEventListener('focusin', (e) => {
    const el = e.target as Element;
    if (el.matches && el.matches(':focus-visible[data-tip]')) arm(el);
  });
  document.addEventListener('focusout', hide);
  document.addEventListener('pointerdown', hide, true);
  document.addEventListener('keydown', (e) => fieldKey(e) || hide(), true);
  window.addEventListener(
    'scroll',
    () => {
      if (cur) hide();
    },
    true,
  );
  window.addEventListener('blur', hide);
}
