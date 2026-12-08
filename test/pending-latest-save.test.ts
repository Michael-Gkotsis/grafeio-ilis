// @vitest-environment jsdom
// The bar «Δεν αποθηκεύτηκαν οι αλλαγές» must save what the card holds NOW, not what it held at the first change.
// Found by the sergeant simulation (6/12): a text typed into Ρυθμίσεις › «Μονάδα και έντυπα» and saved from the bar kept
// only its first letter, and the toast said «Αποθηκεύτηκαν οι ρυθμίσεις».
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { discardAll, pendingNow, saveAll, usePending } from '../src/renderer/shared/lib/pending';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface CardProps {
  text: string;
  saved: string[];
  dropped: string[];
}
/** A card that is dirty while it has text; `save` and `discard` close over the text of the render. */
function Card({ text, saved, dropped }: CardProps) {
  usePending(text !== '', {
    label: 'Κάρτα',
    save: () => {
      saved.push(text);
      return true;
    },
    discard: () => {
      dropped.push(text);
    },
  });
  return null;
}

describe('unsaved changes: the bar acts on the latest state of the card', () => {
  const host = document.createElement('div');
  const root = createRoot(host);
  const saved: string[] = [];
  const dropped: string[] = [];
  const show = (text: string) => act(() => root.render(createElement(Card, { text, saved, dropped })));
  afterEach(() => {
    saved.length = 0;
    dropped.length = 0;
    return show('');
  });

  it('saveAll saves the whole typed text, not its first letter', async () => {
    await show('');
    await show('Κ'); // the first key makes the card dirty
    await show('ΚΕ');
    await show('ΚΕΝΤΡΟ ΕΚΠΑΙΔΕΥΣΗΣ');
    expect(await saveAll()).toBe(true);
    expect(saved).toEqual(['ΚΕΝΤΡΟ ΕΚΠΑΙΔΕΥΣΗΣ']);
  });

  it('discardAll and pendingNow see the latest card too', async () => {
    await show('Α');
    await show('ΑΒΓ');
    pendingNow()[0].save();
    discardAll();
    expect(saved).toEqual(['ΑΒΓ']);
    expect(dropped).toEqual(['ΑΒΓ']);
  });
});
