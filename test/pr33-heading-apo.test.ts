// PR 3.3, Q11 (P-071, Michael 15/12): the heading of the duty paper lists is «ΑΠΟ», without the accent.
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';

describe('froura templates', () => {
  it.each(['froura.xlsx', 'froura-spen.xlsx'])('%s has the heading ΑΠΟ and never ΑΠΌ', async (name) => {
    const zip = await JSZip.loadAsync(fs.readFileSync(path.join(__dirname, '..', 'templates', name)));
    const xml = await zip.file('xl/worksheets/sheet1.xml')!.async('string');
    // the template writes capitals as numeric entities: ΑΠΟ = &#913;&#928;&#927;, the old ΑΠΌ ended with &#908;
    expect(xml).toContain('&#913;&#928;&#927;');
    expect(xml).not.toContain('&#913;&#928;&#908;');
  });
});
