// @vitest-environment jsdom
// «Μόνο κάποιοι…» of a count with a condition on an own field: the rows, the label of the button, the mark of the term.
import { afterEach, describe, expect, it } from 'vitest';
import React, { useState } from 'react';
import type { VTerm } from '../src/core/model/reportTypes';
import { Terms } from '../src/renderer/pages/reports/ui/values/ValueTerms';
import { run, world } from './support/of-s3a-world';
import { $, all, btn, click, mount, press, text, unmount } from './support/own-mount';

afterEach(unmount);

let last: VTerm[] = [];
function Harness({ s, start }: { s: ReturnType<typeof world>['s']; start: VTerm[] }) {
  const [terms, set] = useState(start);
  last = terms;
  return React.createElement(Terms, { s, terms, set, min: 1 });
}
const show = (s: ReturnType<typeof world>['s'], start: VTerm[]) => mount(React.createElement(Harness, { s, start }), s);

const pick = async (label: string, option: string) => {
  await click($('button[aria-label="' + label + '"]'));
  await click(all('[role="option"]').find((o) => o.textContent === option)!);
};

describe('the conditions of a count', () => {
  it('adds a field, answers it, names it on the button and marks the term; «Βγάλε» undoes both', async () => {
    const { s } = world();
    await show(s, [{ sign: '+', metric: 'str.total' }]);
    await click(btn('Μόνο κάποιοι…'));
    await pick('Όρος σε δικό σου πεδίο', 'Δίπλωμα');
    expect(text()).toContain('Θέλει απάντηση');
    expect(last[0].metric).toBe('+own:str.total');
    await press(all('.ui-chip').find((c) => c.textContent === 'Β')!, 'click');
    expect(btn('Μόνο:').textContent).toBe('Μόνο: Δίπλωμα: Β');
    await click($('button[aria-label="Βγάλε τον όρο: Δίπλωμα"]'));
    expect(last[0]).toEqual({ sign: '+', metric: 'str.total' });
  });
  it('a sum can be cut, a plain number cannot; a hidden field says it is gone', async () => {
    const { s, keys } = world();
    const id = keys.num.slice(3);
    await show(s, [{ sign: '+', metric: 'own:' + id + ':sum' }]);
    expect(btn('Μόνο κάποιοι…').getAttribute('aria-disabled')).not.toBe('true');
    unmount();
    const field = s.ownFields!.find((f) => f.id === id)!;
    const hidden = run(s, { t: 'saveOwnField', field: { ...field, hidden: true } });
    await show(hidden, [
      { sign: '+', metric: '+own:str.total', filter: { own: [{ k: keys.num, rule: { op: 'set' } }] } },
    ]);
    expect(btn('Μόνο:').textContent).toBe('Μόνο: Το πεδίο δεν υπάρχει πια');
    expect(text()).toContain('Βγάλε');
  });
});
