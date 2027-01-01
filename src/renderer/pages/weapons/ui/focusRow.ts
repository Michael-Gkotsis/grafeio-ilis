// Moves the cursor to the field of another row of the weapons table.
// Purpose: `focusRow(field, i)`, used by Enter / ↑ / ↓ inside a row field. A row that shows text in place of the field
//   is opened: its cell is pressed and the field takes the cursor.
// Does NOT: write anything; blurring when there is no such row is the caller's job.
// Owner layer: renderer/pages/weapons. Why: moved verbatim from screens/weapons.ts (Phase 6); the table draws only the
//   visible rows, so the helper scrolls to the row first.
// Covering test: test/screens-main.test.ts (weapons), test/weapons-look-box.test.ts.
import { ROW_H, WHEAD } from '../model/layout';

/**
 * Goes to the field of row `i`. If the row is not in the page, scrolls there first and focuses on the next frames.
 * @param f - the `data-wf` field: `weapon`, `rack` or `wpos`
 * @returns `false` when there is no such row (the caller blurs), else `true`
 */
export const focusRow = (f: string, i: number): boolean => {
  const find = () =>
    document.querySelector<HTMLElement>(
      'input[data-wf="' + f + '"][data-wrow="' + i + '"], button[data-wopen~="' + f + '"][data-wrow="' + i + '"]',
    );
  const go = (el: HTMLElement) => {
    el.scrollIntoView({ block: 'nearest' });
    if (el instanceof HTMLInputElement) {
      el.focus();
      el.select();
    } else {
      el.dataset.want = f;
      el.click();
    }
  };
  const el = find();
  if (el) {
    go(el);
    return true;
  }
  const box = document.querySelector('.weapons__body') as HTMLElement | null;
  // with lines of second weapons the row of person `i` is not the line `i`: the table lists where each person is
  const at = (document.querySelector('.ptable--weapons') as HTMLElement | null)?.dataset.itemof;
  const lines = at ? at.split(',').map(Number) : null;
  if (!box || i < 0 || i >= (lines ? lines.length : Number(box.dataset.rows || 0))) return false;
  const rowH = Number(box.closest<HTMLElement>('.ptable--weapons')?.dataset.rowh) || ROW_H;
  box.scrollTop = Math.max(0, WHEAD + (lines ? lines[i] : i) * rowH - box.clientHeight / 2);
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const x = find();
      if (x) go(x);
    }),
  );
  return true;
};
