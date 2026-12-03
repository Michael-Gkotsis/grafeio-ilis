// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Τακτικοί αριθμοί στα αρχεία που γράφει η εφαρμογή: «1ο», «2η», «3ος», όχι «1Ο» (Michael, 26/11). Όλα τα άλλα μένουν με κεφαλαία.
import { describe, it, expect } from 'vitest';
import { capsOrd, lowerOrd, upper, upperKey, upperOrd } from '../src/shared/text';
import { Workbook } from '../src/main/xlsx';

describe('upperOrd', () => {
  it('ο τακτικός αριθμός κρατά μικρή την κατάληξη', () => {
    expect(upperOrd('1ο')).toBe('1ο');
    expect(upperOrd('2η ΕΠΧΙΑ Ν/Σ')).toBe('2η ΕΠΧΙΑ Ν/Σ');
    expect(upperOrd('θαλαμοφύλακας 3ος (Α΄)')).toBe('ΘΑΛΑΜΟΦΥΛΑΚΑΣ 3ος (Α΄)');
    expect(upperOrd('ημερήσιας αναφοράς 4ης ίλης της 12 οκτ 26')).toBe('ΗΜΕΡΗΣΙΑΣ ΑΝΑΦΟΡΑΣ 4ης ΙΛΗΣ ΤΗΣ 12 ΟΚΤ 26');
    expect(upperOrd('δυναμολόγιο 2ου θαλάμου')).toBe('ΔΥΝΑΜΟΛΟΓΙΟ 2ου ΘΑΛΑΜΟΥ');
    expect(upperOrd('μετάθεση στο 2ο σπ.')).toBe('ΜΕΤΑΘΕΣΗ ΣΤΟ 2ο ΣΠ.');
    expect(upperOrd('1Ο, 2Η και 10ΟΣ')).toBe('1ο, 2η ΚΑΙ 10ος');
  });
  it('ό,τι δεν είναι τακτικός αριθμός μένει με κεφαλαία', () => {
    expect(upperOrd('Θ1α')).toBe('Θ1Α');                 // θέση: γράμμα πριν τον αριθμό
    expect(upperOrd('ΟΜΑΔΑ 12ΧΧ')).toBe('ΟΜΑΔΑ 12ΧΧ');
    expect(upperOrd('2 ο')).toBe('2 Ο');                  // με κενό δεν είναι κολλητά
    expect(upperOrd('1ΟΜΑΔΑ')).toBe('1ΟΜΑΔΑ');            // συνέχεια με γράμμα: λέξη
    expect(upperOrd('ΟΝΟΜΑ ΟΗ')).toBe('ΟΝΟΜΑ ΟΗ');
    expect(upperOrd('Στέρηση εξόδου')).toBe('ΣΤΕΡΗΣΗ ΕΞΟΔΟΥ');
    expect(upperOrd(null)).toBe('');
  });
});

describe('Excel: κελιά και λίστες', () => {
  it('το κείμενο που γράφει η εφαρμογή κρατά την κατάληξη μικρή, και η λίστα επιλογής ίδια', async () => {
    const wb = await Workbook.blank('ΕΛΕΓΧΟΣ'); const ws = await wb.sheet('ΕΛΕΓΧΟΣ');
    ws.set('A1', '2η επχία ν/σ'); ws.set('A2', 'Μαγειρεία 5ος'); ws.set('A3', 'θ1α');
    ws.addListValidation('B1:B5', ['1ο', '2η', 'Άλλο']);
    const back = await Workbook.open(await wb.save()); const rows = await back.values('ΕΛΕΓΧΟΣ');
    expect([rows[0][0], rows[1][0], rows[2][0]]).toEqual(['2η ΕΠΧΙΑ Ν/Σ', 'ΜΑΓΕΙΡΕΙΑ 5ος', 'Θ1Α']);
    const sheetXml = await (await import('jszip')).default.loadAsync(await back.save()).then(z => z.file('xl/worksheets/sheet1.xml')!.async('string'));
    expect(sheetXml).toContain('<formula1>&quot;1ο,2η,ΑΛΛΟ&quot;</formula1>');
  });
});

describe('lowerOrd (screen text)', () => {
  it('gives the ordinal ending its lower case back and keeps accents', () => {
    expect(lowerOrd('4ΗΣ ΙΛΗΣ')).toBe('4ης ΙΛΗΣ');
    expect(lowerOrd('2Η ΕΠΧΙΑ ΛΉΞΗ')).toBe('2η ΕΠΧΙΑ ΛΉΞΗ');
    expect(lowerOrd('Θ1Α')).toBe('Θ1Α');
  });
});

describe('upper σε όλη την εφαρμογή (Michael, 3/12)', () => {
  it('upper, capsOrd και lowerOrd κρατούν μικρή την κατάληξη· το upperKey (κλειδιά, αναζήτηση) δεν την αλλάζει', () => {
    expect(upper('μετάθεση στην 2η επχία')).toBe('ΜΕΤΑΘΕΣΗ ΣΤΗΝ 2η ΕΠΧΙΑ');
    expect(upper('υπηρεσία σκοπός 3ης σκοπιάς (α)')).toBe('ΥΠΗΡΕΣΙΑ ΣΚΟΠΟΣ 3ης ΣΚΟΠΙΑΣ (Α)');
    expect(upper('1ΟΣ ΛΟΧΟΣ')).toBe('1ος ΛΟΧΟΣ');
    expect(upper('Θ1α')).toBe('Θ1Α');
    expect(capsOrd('2η επχια')).toBe('2η ΕΠΧΙΑ');
    expect(capsOrd('άδεια 1ος')).toBe('ΆΔΕΙΑ 1ος');
    expect(lowerOrd('2Η ΕΠΧΙΑ 10ΟΣ Θ1Α')).toBe('2η ΕΠΧΙΑ 10ος Θ1Α');
    expect(upperKey('2η επχία')).toBe('2Η ΕΠΧΙΑ');
    expect(upperOrd).toBe(upper);
  });
});

describe('Excel: κείμενο που ήρθε από το έντυπο (save lowerOrd, Michael 3/12)', () => {
  const book = async (f?: string) => {
    const wb = await Workbook.blank('ΕΛΕΓΧΟΣ'); const ws = await wb.sheet('ΕΛΕΓΧΟΣ');
    ws.set('A1', 'x'); ws.set('A2', 'y');
    if (f) ws.setFormula('A3', f);
    const zip = await (await import('jszip')).default.loadAsync(await wb.save());
    // κελιά όπως στα έντυπα: inlineStr με χαρακτήρες &#919; και λίστα επιλογής με κεφαλαία
    const sh = (await zip.file('xl/worksheets/sheet1.xml')!.async('string'))
      .replace(/<c r="A1"[^>]*>.*?<\/c>/, '<c r="A1" t="inlineStr"><is><t>2&#919; &#917;&#928;&#935;&#921;&#913;</t></is></c>')
      .replace(/<c r="A2"[^>]*>.*?<\/c>/, '<c r="A2" t="inlineStr"><is><t>Θ1α και 10Ο ΤΑΓΜΑ</t></is></c>')
      .replace('</sheetData>', '</sheetData><dataValidations count="1"><dataValidation type="list" sqref="B1"><formula1>&quot;1Ο,2Η,ΑΛΛΟ&quot;</formula1></dataValidation></dataValidations>');
    zip.file('xl/worksheets/sheet1.xml', sh);
    return Workbook.open(await zip.generateAsync({ type: 'nodebuffer' }));
  };
  it('με lowerOrd: κελιά και λίστα παίρνουν μικρή κατάληξη, ό,τι άλλο μένει', async () => {
    const wb = await book(); const out = await (await import('jszip')).default.loadAsync(await wb.save({ lowerOrd: true }));
    const x = await out.file('xl/worksheets/sheet1.xml')!.async('string');
    expect(x).toContain('2η ΕΠΧΙΑ'); expect(x).toContain('Θ1α και 10ο ΤΑΓΜΑ'); expect(x).toContain('&quot;1ο,2η,ΑΛΛΟ&quot;');
  });
  it('χωρίς lowerOrd (αρχεία του χρήστη): τίποτα δεν αλλάζει', async () => {
    const wb = await book(); const x = await (await import('jszip')).default.loadAsync(await wb.save()).then(z => z.file('xl/worksheets/sheet1.xml')!.async('string'));
    expect(x).toContain('2&#919; &#917;&#928;&#935;&#921;&#913;'); expect(x).toContain('10Ο ΤΑΓΜΑ');
  });
  it('με EXACT/FIND σε τύπο: τίποτα δεν αλλάζει', async () => {
    const wb = await book('EXACT(A1,"2Η ΕΠΧΙΑ")'); const x = await (await import('jszip')).default.loadAsync(await wb.save({ lowerOrd: true })).then(z => z.file('xl/worksheets/sheet1.xml')!.async('string'));
    expect(x).toContain('2&#919; &#917;&#928;&#935;&#921;&#913;'); expect(x).not.toContain('2η ΕΠΧΙΑ');
  });
});

describe('οθόνη: Γρήγορη εισαγωγή γράφει κεφαλαία με κώδικα (Michael, 3/12)', () => {
  it('το text-transform δεν μένει στο πεδίο και η γραμμή δείχνει «2η»', async () => {
    const css = (await import('fs')).readFileSync(new URL('../src/renderer/app/styles/legacy.css', import.meta.url), 'utf8');
    expect(/\.qa__in\{[^}]*text-transform/.test(css)).toBe(false);
    const { renderToStaticMarkup } = await import('react-dom/server'); const { createElement } = await import('react'); const { QuickAddRow } = await import('../src/renderer/features/quick-add/ui/QuickAddRow');
    const r = { rank: '', last: 'παπαδοπουλος 2η', first: '', spec: '', asm: '', phone: '', room: '', si: '' } as never;
    const x = renderToStaticMarkup(createElement('table', null, createElement('tbody', null, createElement(QuickAddRow, { r, i: 0, err: null, lists: {}, onCell() {}, onKey() {}, onPaste() {}, onDel() {}, tail: false, af: false } as never))));
    expect(x).toContain('value="ΠΑΠΑΔΟΠΟΥΛΟΣ 2η"');
  });
});
