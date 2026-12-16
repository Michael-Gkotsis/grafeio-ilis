// @vitest-environment jsdom
// biome-ignore-all format: dense test code
// PC.1b (Michael 15/12, mockups C1–C3): the field «text with values». First the pure rules (text and words, «{{query»,
// the list filter without accents, put / replace / take out a word), then the field in jsdom: chips, «{{» opens the list,
// Enter puts the word, Esc keeps «{{». Only made-up texts.
import { afterEach, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MAP_WORDS } from '../src/core/excel-in/cellMap';
import { TEXT_WORDS } from '../src/core/forms/textWords';
import { DATE_FORMS, OLD_WORDS, chipSig, editorHtml, filterWords, groupWords, hasDateForms, insertAt, joinSegments, oldVersionNote, queryAt, replaceRange, splitText, wordAt } from '../src/renderer/shared/lib/valueText';
import { readText } from '../src/renderer/shared/ui/valueTextDom';
import { ValueText } from '../src/renderer/shared/ui';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const sample = (w: string) => ({ '{date}': '16/12/2026', '{dateShort}': '16/12/26', '{ly}': '' }[w] ?? 'τιμή');

describe('το κείμενο και οι τιμές του (καθαρός κανόνας)', () => {
  it('χωρίζει σε κείμενο και γνωστές τιμές και ξανακολλάει το ίδιο κείμενο· η άγνωστη {x} μένει κείμενο', () => {
    const t = 'ΚΑΤΑΣΤΑΣΗ ΤΗΣ {date} {zzz} και {ly}';
    const segs = splitText(t);
    expect(segs.map(s => s.kind)).toEqual(['text', 'word', 'text', 'word']);
    expect(segs[2]).toMatchObject({ kind: 'text', text: ' {zzz} και ' });
    expect(joinSegments(segs)).toBe(t);
    expect(splitText('')).toEqual([]);
    expect(wordAt(t, 'ΚΑΤΑΣΤΑΣΗ ΤΗΣ '.length)).toMatchObject({ w: '{date}' });
    expect(wordAt(t, 3)).toBeUndefined();
  });
  it('το queryAt βρίσκει το «{{γράμματα» πριν τον κέρσορα· ένα «{» δεν ανοίγει τίποτα', () => {
    expect(queryAt('ΩΡΑ {{ώρ', 8)).toEqual({ start: 4, query: 'ώρ' });
    expect(queryAt('ΩΡΑ {{', 6)).toEqual({ start: 4, query: '' });
    expect(queryAt('ΩΡΑ {ώρ', 7)).toBeNull();
    expect(queryAt('ΩΡΑ {{ώρ}', 9)).toBeNull();
    expect(queryAt('{{ώρ α', 3)).toEqual({ start: 0, query: 'ώ' });   // only what is before the caret counts
    expect(queryAt('{{{x', 4)).toEqual({ start: 1, query: 'x' });
  });
  it('το φίλτρο ψάχνει ελληνικά χωρίς τόνους και κεφαλαία, σε όνομα, ομάδα, παρατσούκλι και την ίδια την τιμή', () => {
    expect(filterWords('ημ').map(x => x.w)).toEqual(expect.arrayContaining(['{date}', '{dateLong}', '{dateNext}']));
    expect(filterWords('ΜΕΡΑΣ').map(x => x.w)).toEqual(expect.arrayContaining(['{ly}', '{dy}']));
    expect(filterWords('ΩΡΑ').map(x => x.w)).toEqual(expect.arrayContaining(['{out}', '{back}', '{change}']));
    expect(filterWords('λοχιασ').map(x => x.w)).toEqual(expect.arrayContaining(['{sergeant}', '{ly}']));
    expect(filterWords('ωρα εξοδου').map(x => x.w)).toEqual(['{out}']);
    expect(filterWords('strength').map(x => x.w)).toEqual(['{strength}']);
    expect(filterWords('').length).toBe(TEXT_WORDS.length);
    expect(filterWords('ξψζωω')).toEqual([]);
    expect(groupWords(filterWords('')).map(g => g.group)[0]).toBe('Ημερομηνία');
    expect(groupWords(filterWords('ξψζωω'))).toEqual([]);
  });
  it('βάζει τιμή στη θέση του «{{γράμματα», στον κέρσορα ή στο τέλος· αλλάζει και βγάζει τιμή', () => {
    expect(insertAt('ΩΡΑ {{ώρ', 8, '{out}')).toEqual({ text: 'ΩΡΑ {out}', caret: 9 });
    expect(insertAt('ΑΒ', 1, '{date}')).toEqual({ text: 'Α{date}Β', caret: 7 });
    expect(insertAt('ΑΒ', null, '{date}')).toEqual({ text: 'ΑΒ{date}', caret: 8 });
    expect(replaceRange('Α {date} Β', 2, 8, '{dateShort}')).toEqual({ text: 'Α {dateShort} Β', caret: 13 });
    expect(replaceRange('Α {date} Β', 2, 8, '')).toEqual({ text: 'Α  Β', caret: 2 });
    expect(hasDateForms('{date}')).toBe(true); expect(hasDateForms('{ly}')).toBe(false);
    expect(DATE_FORMS.map(f => f.w)).toEqual(['{date}', '{dateShort}', '{dateLong}', '{dateDay}']);
  });
  it('οι τιμές που δεν ξέρει η παλιά έκδοση δίνουν τη σημείωση· η λίστα των παλιών = MAP_WORDS', () => {
    expect([...OLD_WORDS]).toEqual([...MAP_WORDS]);
    expect(oldVersionNote('ΩΡΑ {out} {date}')).toBe('');
    expect(oldVersionNote('Λ/Υ {ly}')).toBe('Μια παλιά έκδοση της εφαρμογής θα γράψει «{ly}» όπως είναι.');
  });
  it('το HTML του πεδίου έχει ένα chip «όνομα (τιμή)» για κάθε τιμή και το readText δίνει πίσω το ίδιο κείμενο', () => {
    const html = editorHtml('ΤΗΣ {date}{ly} & <b>', sample);
    expect(html).toContain('data-w="{date}"'); expect(html).toContain('Ημερομηνία (16/12/2026)'); expect(html).toContain('Λ/Υ της μέρας (κενό)');
    expect(html).toContain('&amp; &lt;b&gt;');
    const box = document.createElement('div'); box.innerHTML = html;
    expect(readText(box)).toBe('ΤΗΣ {date}{ly} & <b>');
    expect(chipSig('ΤΗΣ {date}', sample)).toBe('{date}=Ημερομηνία (16/12/2026)');
    expect(chipSig('χωρίς', sample)).toBe('');
  });
});

let root: Root | null = null; let host: HTMLElement | null = null;
afterEach(() => { act(() => root?.unmount()); host?.remove(); root = null; host = null; });
function mount(value: string, changes: string[]) {
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const Wrap = () => { const [v, setV] = React.useState(value); return React.createElement(ValueText, { value: v, onChange: (t: string) => { changes.push(t); setV(t); }, sample, id: 'f', label: 'Κείμενο' }); };
  act(() => { root!.render(React.createElement(Wrap)); });
  return document.getElementById('f') as HTMLElement;
}
const type = (box: HTMLElement, text: string) => act(() => {
  box.textContent = text; box.focus();
  const range = document.createRange(); range.selectNodeContents(box); range.collapse(false);
  const sel = window.getSelection()!; sel.removeAllRanges(); sel.addRange(range);
  box.dispatchEvent(new Event('input', { bubbles: true }));
});
const key = (box: HTMLElement, k: string) => act(() => { box.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); });

describe('το πεδίο στο jsdom', () => {
  it('δείχνει κάθε γνωστή τιμή ως chip με την τιμή της σήμερα και κρατά το κείμενο με τις τιμές', () => {
    const changes: string[] = [];
    const box = mount('ΚΑΤΑΣΤΑΣΗ ΤΗΣ {date}', changes);
    expect(box.querySelector('.vtext__chip')!.textContent).toBe('Ημερομηνία (16/12/2026)');
    expect(readText(box)).toBe('ΚΑΤΑΣΤΑΣΗ ΤΗΣ {date}');
    expect(document.querySelector('.vtext__note')).toBeNull();
  });
  it('το «{{» ανοίγει τη λίστα· Enter βάζει την τιμή· το Esc κρατά το «{{» όπως είναι· ένα «{» δεν ανοίγει', () => {
    const changes: string[] = [];
    const box = mount('', changes);
    type(box, 'ΩΡΑ {');
    expect(document.querySelector('.vtext__pop')).toBeNull();
    type(box, 'ΩΡΑ {{εξοδ');
    expect(document.querySelector('.vtext__pop')).not.toBeNull();
    expect([...document.querySelectorAll('.vtext__opt')].map(x => x.textContent)).toEqual(['Ώρα εξόδουτιμή']);
    expect(document.querySelector('.vtext__foot')!.textContent).toContain('1 από ' + TEXT_WORDS.length + ' τιμές');
    key(box, 'Enter');
    expect(changes.at(-1)).toBe('ΩΡΑ {out}');
    expect(document.querySelector('.vtext__pop')).toBeNull();
    expect(box.querySelector('.vtext__chip')!.textContent).toBe('Ώρα εξόδου (τιμή)');
    // Esc: the list closes, the text stays as typed
    type(box, 'ΩΡΑ {out} {{');
    expect(document.querySelector('.vtext__pop')).not.toBeNull();
    key(box, 'Escape');
    expect(document.querySelector('.vtext__pop')).toBeNull();
    expect(readText(box)).toBe('ΩΡΑ {out} {{');
  });
  it('το Enter με κλειστή λίστα δεν γράφει νέα γραμμή· το κουμπί «{ } Τιμή» ανοίγει την ίδια λίστα· τα βελάκια αλλάζουν γραμμή', () => {
    const changes: string[] = [];
    const box = mount('Α', changes);
    const e = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    act(() => { box.dispatchEvent(e); });
    expect(e.defaultPrevented).toBe(true);
    const btn = [...document.querySelectorAll('button')].find(b => /Τιμή/.test(b.textContent || ''))!;
    act(() => { btn.click(); });
    expect(document.querySelectorAll('.vtext__opt').length).toBe(TEXT_WORDS.length);
    key(box, 'ArrowDown');
    expect(document.querySelectorAll('.vtext__opt')[1].getAttribute('aria-selected')).toBe('true');
    key(box, 'Enter');
    expect(changes.at(-1)).toBe('Α{dateLong}');
  });
  it('ένα chip ημερομηνίας ανοίγει τις μορφές της· «Βγάλε την τιμή» τη σβήνει· μια τιμή που δεν ξέρει η παλιά έκδοση έχει σημείωση', () => {
    const changes: string[] = [];
    const box = mount('Λ/Υ {ly} {date}', changes);
    expect(document.querySelector('.vtext__note')!.textContent).toContain('«{ly}»');
    const chips = box.querySelectorAll<HTMLElement>('.vtext__chip');
    act(() => { chips[1].click(); });
    const menu = document.querySelector('.vtext__menu')!;
    expect([...menu.querySelectorAll('.vtext__opt')].map(x => x.textContent)).toEqual(['16/12/2026κανονική', '16/12/26σύντομη', 'τιμήολογράφως', 'τιμήμε την ημέρα']);
    act(() => { ([...menu.querySelectorAll('button')].find(b => /σύντομη/.test(b.textContent || '')) as HTMLElement).click(); });
    expect(changes.at(-1)).toBe('Λ/Υ {ly} {dateShort}');
    act(() => { box.querySelectorAll<HTMLElement>('.vtext__chip')[0].click(); });
    expect(document.querySelectorAll('.vtext__menu .vtext__opt').length).toBe(0);   // {ly} has no forms
    act(() => { ([...document.querySelectorAll('.vtext__menu button')].find(b => /Βγάλε/.test(b.textContent || '')) as HTMLElement).click(); });
    expect(changes.at(-1)).toBe('Λ/Υ  {dateShort}');
  });
});
