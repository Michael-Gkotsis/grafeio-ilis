// @vitest-environment jsdom
// Η μπάρα «Δεν αποθηκεύτηκαν οι αλλαγές» αποθηκεύει ό,τι έχει η κάρτα ΤΩΡΑ, όχι ό,τι είχε στην πρώτη αλλαγή.
// Βρέθηκε στην προσομοίωση λοχία (6/12): κείμενο στις Ρυθμίσεις › «Μονάδα και έντυπα» που αποθηκεύτηκε από τη μπάρα
// κράτησε μόνο το πρώτο του γράμμα, και το μήνυμα έλεγε «Αποθηκεύτηκαν οι ρυθμίσεις».
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { discardAll, pendingNow, saveAll, usePending } from '../src/renderer/pending';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface CardProps {
  text: string;
  saved: string[];
  dropped: string[];
}
/** Κάρτα με εκκρεμότητα όσο έχει κείμενο· τα `save` και `discard` βλέπουν το κείμενο του render τους. */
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

describe('εκκρεμότητες: η μπάρα δουλεύει με την τελευταία κατάσταση της κάρτας', () => {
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

  it('το saveAll αποθηκεύει όλο το κείμενο, όχι το πρώτο γράμμα', async () => {
    await show('');
    await show('Κ'); // το πρώτο πλήκτρο δηλώνει την εκκρεμότητα
    await show('ΚΕ');
    await show('ΚΕΝΤΡΟ ΕΚΠΑΙΔΕΥΣΗΣ');
    expect(await saveAll()).toBe(true);
    expect(saved).toEqual(['ΚΕΝΤΡΟ ΕΚΠΑΙΔΕΥΣΗΣ']);
  });

  it('και τα discardAll, pendingNow βλέπουν την τελευταία κάρτα', async () => {
    await show('Α');
    await show('ΑΒΓ');
    pendingNow()[0].save();
    discardAll();
    expect(saved).toEqual(['ΑΒΓ']);
    expect(dropped).toEqual(['ΑΒΓ']);
  });
});
