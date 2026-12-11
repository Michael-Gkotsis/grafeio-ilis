// biome-ignore-all format: moved from test/elegxos-2611-p5-exodoi.test.ts as it is (dense lines)
// Shared by test/elegxos-2611-p5-exodoi.test.ts and test/elegxos-2611-p5-exodoi-forms.test.ts (check of 25/11, Π5): the check of every text
// cell of an output file. Owner layer: test only.
// Checks every text cell: nothing broken, no ISO date or date with a two-digit year, no day/month with one digit.
export function badCells(rows: unknown[][], sh: string): string[] {
  const out: string[] = [];
  rows.forEach((r, i) => r.forEach((c, j) => {
    if (typeof c !== 'string') return;
    if (/undefined|NaN|null|\[object/.test(c) || /\d{4}-\d\d-\d\d/.test(c) || /(^|[^\d/])\d{1,2}\/\d{1,2}\/\d{2}(?![\d/])/.test(c) || /(^|[^\d])\d\/\d{1,2}\/\d{4}/.test(c)) out.push(sh + ' ' + (i + 1) + ':' + (j + 1) + ' ' + JSON.stringify(c.slice(0, 50)));
  }));
  return out;
}
