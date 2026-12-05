// biome-ignore-all format: dense test code, one line per check
// UX v2 step 4 (plan sections 7 and 9): a setup row shows the sentence, «Τώρα: …» and its button; the back line.
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BackLine, SettingList, SettingRow } from '../src/renderer/shared/ui';

describe('γραμμή ρύθμισης και γραμμή επιστροφής', () => {
  it('η γραμμή έχει όνομα, πρόταση, «Τώρα:» και κουμπί με το όνομα της ρύθμισης', () => {
    const html = renderToStaticMarkup(h(SettingList, null, h(SettingRow, { title: 'Αργίες', text: 'Οι αργίες.', now: 'μόνο οι επίσημες', onClick: () => {} })));
    expect(html).toContain('Αργίες');
    expect(html).toContain('Τώρα: ');
    expect(html).toContain('μόνο οι επίσημες');
    expect(html).toContain('aria-label="Άνοιξε ›: Αργίες"');
  });
  it('χωρίς τιμή δεν γράφει «Τώρα:» και χωρίς λειτουργία δεν βάζει κουμπί', () => {
    const html = renderToStaticMarkup(h(SettingRow, { title: 'Χ' }));
    expect(html).not.toContain('Τώρα');
    expect(html).not.toContain('<button');
  });
  it('η γραμμή επιστροφής έχει κουμπιά για τα βήματα και όνομα για την τελευταία σελίδα', () => {
    const html = renderToStaticMarkup(h(BackLine, { steps: [{ label: 'Ρυθμίσεις', onClick: () => {} }, { label: 'Υπηρεσίες', onClick: () => {} }, { label: 'Αργίες' }] }));
    expect(html).toContain('‹ Ρυθμίσεις');
    expect(html.match(/<button/g)).toHaveLength(2);
    expect(html).toContain('<b aria-current="page">Αργίες</b>');
  });
});
