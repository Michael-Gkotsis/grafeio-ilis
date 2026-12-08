// biome-ignore-all format: dense test code, one line per check
// Έντυπα redesign, step H (plan `designs/entypa-ux-2026-12-05/sxedio.md`, section 6): the bar at the bottom of the two
// «Χάρτης…» screens (src/renderer/features/cell-map/ui/MapFoot.tsx). It says in one sentence what is missing before
// «Αποθήκευση και χρήση» opens (before, only the tip of the closed button said it), or that the map is complete. The
// two saves keep their rules: «for later» is closed only while the map has no cell, «save and use» while something is
// missing.
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FOOT_READY, MapFoot, footSay, type MapFootProps } from '../src/renderer/features/cell-map/ui/MapFoot';
import { whyNotReady } from '../src/renderer/features/cell-map';
import { buttonsOf, textOfHtml } from './support/html';

const draw = (p: Partial<MapFootProps>) => renderToStaticMarkup(createElement(MapFoot, { why: '', empty: false, moved: false, save: () => {}, ...p }));
const say = (html: string) => ({ text: textOfHtml((html.match(/<span class="(cmap__say[^"]*)">(.*?)<\/span>/) || [])[2] || ''), ask: /class="cmap__say cmap__say--ask"/.test(html) });
const btn = (html: string, label: string) => buttonsOf(html).find(b => b.label === label)!;

describe('«Χάρτης…»: η πρόταση της κάτω μπάρας', () => {
  it('όταν κάτι λείπει, λέει τι λείπει, σαν πρόταση με τελεία', () => {
    expect(footSay('Ο χάρτης δεν έχει κανένα κελί')).toEqual({ text: 'Ο χάρτης δεν έχει κανένα κελί.', ask: true });
    expect(footSay('Θέσεις χωρίς κελί: Μαγειρεία, Σκοποί')).toEqual({ text: 'Θέσεις χωρίς κελί: Μαγειρεία, Σκοποί.', ask: true });
    // a reason that already ends with a mark keeps it
    expect(footSay('Επικεφαλίδες που θέλουν απάντηση: «Α», «Β», «Γ», «Δ»…').text).toBe('Επικεφαλίδες που θέλουν απάντηση: «Α», «Β», «Γ», «Δ»…');
    expect(footSay('Δες πρώτα τα κελιά που άλλαξαν θέση.').text).toBe('Δες πρώτα τα κελιά που άλλαξαν θέση.');
  });
  it('μια μακριά λίστα ονομάτων κόβεται στα τρία πρώτα και λέει πόσα ακόμα· ως τρία μένουν όλα', () => {
    expect(footSay('Θέσεις χωρίς κελί: Α, Β, Γ, Δ, Ε').text).toBe('Θέσεις χωρίς κελί: Α, Β, Γ και 2 ακόμα.');
    expect(footSay('Θέσεις χωρίς κελί: Α, Β, Γ').text).toBe('Θέσεις χωρίς κελί: Α, Β, Γ.');
    expect(footSay('Κελιά που δεν γράφονται: B2, C4, D6, E8').text).toBe('Κελιά που δεν γράφονται: B2, C4, D6 και 1 ακόμα.');
    // a reason the rules already cut keeps its own «…» (the count is not known here)
    expect(footSay('Χωρίς κελί: Α, Β, Γ, Δ…').text).toBe('Χωρίς κελί: Α, Β, Γ, Δ…');
  });
  it('όταν δεν λείπει τίποτα, λέει ότι ο χάρτης είναι πλήρης και ότι το αρχείο του χρήστη δεν αλλάζει', () => {
    expect(footSay('')).toEqual({ text: FOOT_READY, ask: false });
    expect(FOOT_READY).toMatch(/^Ο χάρτης είναι πλήρης\./);
    expect(FOOT_READY).toContain('γράφει μόνο στα κελιά του χάρτη');
    expect(FOOT_READY).toContain('δεν αλλάζουν ποτέ');
  });
  it('η πρόταση είναι ο λόγος που δίνει η οθόνη για το κλειστό κουμπί (ένας άδειος χάρτης υπηρεσιών)', () => {
    const why = whyNotReady([], { slots: [], props: [], skip: [], grow: [], ops: [] } as never, null);
    expect(why).toBe('Ο χάρτης δεν έχει κανένα κελί');
    expect(say(draw({ why, empty: true })).text).toBe(why + '.');
  });
});

describe('«Χάρτης…»: η κάτω μπάρα στην οθόνη', () => {
  it('κάτι λείπει: η πρόταση είναι πρώτη και τονισμένη, «Αποθήκευση και χρήση» κλειστό με τον ίδιο λόγο', () => {
    const html = draw({ why: 'Θέσεις χωρίς κελί: Μαγειρεία' });
    expect(say(html)).toEqual({ text: 'Θέσεις χωρίς κελί: Μαγειρεία.', ask: true });
    expect(html.indexOf('cmap__say')).toBeLessThan(html.indexOf('<button'));
    expect(buttonsOf(html).map(b => b.label)).toEqual(['Αποθήκευση για αργότερα', 'Αποθήκευση και χρήση']);
    expect(btn(html, 'Αποθήκευση και χρήση').disabled).toBe(true);
    expect(html).toContain('Θέσεις χωρίς κελί: Μαγειρεία');
    // a half map can be kept for later
    expect(btn(html, 'Αποθήκευση για αργότερα').disabled).toBe(false);
  });
  it('άδειος χάρτης: και τα δύο κουμπιά κλειστά, και το καθένα λέει γιατί', () => {
    const html = draw({ why: 'Ο χάρτης δεν έχει κανένα κελί', empty: true });
    expect(buttonsOf(html).map(b => b.disabled)).toEqual([true, true]);
    expect(say(html).text).toBe('Ο χάρτης δεν έχει κανένα κελί.');
  });
  it('πλήρης χάρτης: ήσυχη πρόταση και τα δύο κουμπιά ανοιχτά', () => {
    const html = draw({});
    expect(say(html)).toEqual({ text: FOOT_READY, ask: false });
    expect(buttonsOf(html).map(b => b.disabled)).toEqual([false, false]);
  });
  it('«Το αρχείο άλλαξε»: το «για αργότερα» λέει τι κάνει η εφαρμογή ως τότε', () => {
    const tip = (html: string) => btn(html, 'Αποθήκευση για αργότερα').attrs['data-tip'];
    expect(tip(draw({}))).toBe('Ο χάρτης μένει μισός. Μέχρι να τον τελειώσεις, το έντυπο αυτό δεν βγαίνει.');
    expect(tip(draw({ moved: true }))).not.toBe(tip(draw({})));
    expect(tip(draw({ moved: true })).length).toBeGreaterThan(20);
  });
});
