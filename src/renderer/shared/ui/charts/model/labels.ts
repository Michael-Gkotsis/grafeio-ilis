// End labels of lines: where each name goes so that no two touch.
// Purpose: `spreadLabels` pushes label positions apart by a minimum gap, keeping their order.
// Does NOT: measure text or draw it (LineChart does).
// Owner layer: renderer/shared/ui/charts/model. Why: three lines that end at 91, 92 and 92 would print their names
//   on top of each other.
// Covering test: test/charts-model.test.ts.

/**
 * @param ys - wanted y of each label (px, top = small), in any order
 * @param gap - the least distance between two labels, px
 * @param lo - top limit, px
 * @param hi - bottom limit, px; when the labels do not fit between the limits the gap shrinks to what fits
 * @returns the y of each label, in the order of `ys`; the order of the labels on the page is the order of `ys` by value
 */
export function spreadLabels(ys: number[], gap: number, lo: number, hi: number): number[] {
  const n = ys.length;
  if (n === 0) return [];
  const g = n > 1 ? Math.min(gap, (hi - lo) / (n - 1)) : gap;
  const order = ys.map((_, i) => i).sort((a, b) => ys[a] - ys[b] || a - b);
  const pos = order.map((i) => Math.min(hi, Math.max(lo, ys[i])));
  // why: the forward pass makes room below, the backward pass gives back what the bottom limit took
  for (let k = 1; k < n; k++) pos[k] = Math.max(pos[k], pos[k - 1] + g);
  if (pos[n - 1] > hi) pos[n - 1] = hi;
  for (let k = n - 2; k >= 0; k--) pos[k] = Math.min(pos[k], pos[k + 1] - g);
  // back to the order of `ys`: label `order[k]` took place k
  const out = order.reduce<number[]>((acc, i, k) => {
    acc[i] = Math.min(hi, Math.max(lo, pos[k]));
    return acc;
  }, new Array<number>(n));
  return out;
}

/**
 * The name of a category on at most `lines` lines of `chars` letters; what does not fit is cut with «…».
 *
 * @param chars - letters that fit on one line (at least 2 are kept)
 * @returns the lines; `cut` = the full name is not all there
 */
export function wrapLabel(text: string, chars: number, lines = 2): { lines: string[]; cut: boolean } {
  const max = Math.max(2, chars);
  const out: string[] = [];
  let rest = text.trim();
  while (rest && out.length < lines) {
    // why the space: break between words when one fits, else inside the long word
    const space = rest.length > max ? rest.lastIndexOf(' ', max) : -1;
    const end = space > 0 ? space : max;
    out.push(rest.slice(0, end).trim());
    rest = rest.slice(end).trim();
  }
  if (rest) out[out.length - 1] = out[out.length - 1].slice(0, max - 1).trimEnd() + '…';
  return { lines: out, cut: !!rest };
}
