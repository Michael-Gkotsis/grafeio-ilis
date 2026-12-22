// One tab stop for the whole table: which control the arrows go to.
//
// Purpose: `nextStop(stops, from, key)` over the places of the buttons of the table (x = column, y = line).
// Does NOT: touch the page (ui/useGridKeys.ts does).
// Owner layer: renderer/pages/tableview (pure). Why: a month has hundreds of pressable numbers; Tab must not stop on each.
// Covering test: test/tableview-view.test.ts.

/** The place of one control. */
export interface Stop {
  x: number;
  y: number;
}

const nearest = <T extends Stop>(list: T[], value: (s: T) => number): T | undefined =>
  list.reduce<T | undefined>((best, s) => (!best || value(s) < value(best) ? s : best), undefined);

/**
 * The control to focus after `key`, or undefined (the key then does nothing).
 * Left and right stay on the line; up and down go to the nearest line that has a control, at the nearest column.
 */
export function nextStop<T extends Stop>(stops: T[], from: Stop, key: string): T | undefined {
  const line = stops.filter((s) => s.y === from.y);
  if (key === 'ArrowLeft')
    return nearest(
      line.filter((s) => s.x < from.x),
      (s) => -s.x,
    );
  if (key === 'ArrowRight')
    return nearest(
      line.filter((s) => s.x > from.x),
      (s) => s.x,
    );
  if (key === 'Home') return nearest(line, (s) => s.x);
  if (key === 'End') return nearest(line, (s) => -s.x);
  const down = key === 'ArrowDown';
  if (!down && key !== 'ArrowUp') return undefined;
  const beyond = stops.filter((s) => (down ? s.y > from.y : s.y < from.y));
  return nearest(beyond, (s) => Math.abs(s.y - from.y) * 1000 + Math.abs(s.x - from.x));
}
