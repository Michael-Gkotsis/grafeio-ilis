// Words of the unit's Word template (P-086): `templateWords` finds every {…} word (also one split across runs) and
// `splitWords` says which the app fills; the export warns about the unknown ones and the .docx stays the same.
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { fillDocx, splitWords, templateWords, unknownWarning } from '../src/main/hdDocx';

async function docx(body: string): Promise<Buffer> {
  const z = new JSZip();
  z.file(
    '[Content_Types].xml',
    '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
  );
  z.file(
    'word/document.xml',
    `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`,
  );
  return z.generateAsync({ type: 'nodebuffer' });
}
const run = (t: string) => `<w:r><w:t>${t}</w:t></w:r>`;

describe('λέξεις του προτύπου Word της Ημερήσιας Διαταγής', () => {
  it('βρίσκει και τη λέξη που το Word έκοψε σε κομμάτια, μία φορά την καθεμία', async () => {
    const buf = await docx(
      `<w:p>${run('ΗΜΕΡΟΜΗΝΙΑ {ΗΜΕΡΟ')}${run('ΜΗΝΙΑ}')}</w:p><w:p>${run('ΑΡΙΘΜΟΣ: {ΑΡΙΘΜΟΣ} και {ΑΡΙΘΜΟΣ}')}</w:p><w:p>${run('{ΚΕΦΑΛΙΔΑ}')}</w:p>`,
    );
    const w = await templateWords(buf);
    expect(w).toEqual(['ΗΜΕΡΟΜΗΝΙΑ', 'ΑΡΙΘΜΟΣ', 'ΚΕΦΑΛΙΔΑ']);
    expect(splitWords(w)).toEqual({ known: ['ΗΜΕΡΟΜΗΝΙΑ', 'ΚΕΦΑΛΙΔΑ'], unknown: ['ΑΡΙΘΜΟΣ'] });
  });
  it('χωρίς λέξη που ξέρει η εφαρμογή: known άδειο', async () => {
    const w = await templateWords(await docx(`<w:p>${run('{Χ}')}</w:p>`));
    expect(splitWords(w)).toEqual({ known: [], unknown: ['Χ'] });
  });
  it('το γέμισμα δεν αλλάζει: η άγνωστη λέξη μένει όπως είναι', async () => {
    const out = await fillDocx(await docx(`<w:p>${run('{ΑΡΙΘΜΟΣ} {ΑΥΔΜ}')}</w:p>`), { ΑΥΔΜ: '7' });
    const xml = await (await JSZip.loadAsync(out)).file('word/document.xml')!.async('string');
    expect(xml).toContain('{ΑΡΙΘΜΟΣ} 7');
  });
  it('η προειδοποίηση της εξαγωγής', () => {
    expect(unknownWarning(['ΑΡΙΘΜΟΣ'])).toBe(
      'Το πρότυπο Word έχει λέξεις που η εφαρμογή δεν ξέρει: {ΑΡΙΘΜΟΣ}. Έμειναν όπως είναι.',
    );
    expect(unknownWarning([])).toBeNull();
  });
});
