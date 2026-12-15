// biome-ignore-all format: dense test code, one line per check
// PR 2.28 (P-006): Latin look-alike letters become Greek in names, only in a word that has a Greek letter too.
import { describe, expect, it } from 'vitest';
import { greekLook, needsGreekLook } from '../src/core/lib/latinNames';

const LAT = { M: 'M', X: 'X', O: 'O', P: 'P', Y: 'Y', T: 'T', A: 'A' };

describe('greekLook', () => {
  it('μια λέξη με ελληνικά και λατινικά γράμματα γίνεται ελληνική', () => {
    expect(greekLook(`${LAT.M}OΣ${LAT.X}OΣ`)).toBe('ΜΟΣΧΟΣ');
    expect(greekLook(`${LAT.P}O${LAT.Y}ΣΣOΣ`)).toBe('ΡΟΥΣΣΟΣ');
    expect(greekLook(`${LAT.T}P${LAT.A}ΓAΣ`)).toBe('ΤΡΑΓΑΣ');
  });
  it('μια λέξη μόνο με λατινικά μένει όπως είναι', () => {
    expect(greekLook('SMITH')).toBe('SMITH');
    expect(greekLook('MIXOS')).toBe('MIXOS');
  });
  it('κάθε λέξη κρίνεται μόνη της (σύνθετο όνομα)', () => {
    expect(greekLook(`${LAT.M}OΣ${LAT.X}OΣ-SMITH`)).toBe('ΜΟΣΧΟΣ-SMITH');
  });
  it('τα πεζά και οι τόνοι δεν χαλάνε', () => {
    expect(greekLook('Μόσxος')).toBe('Μόσχος');
    expect(greekLook('ΜΟΣΧΟΣ')).toBe('ΜΟΣΧΟΣ');
    expect(greekLook('')).toBe('');
  });
  it('needsGreekLook λέει αν αλλάζει κάτι', () => {
    expect(needsGreekLook(`${LAT.M}OΣ${LAT.X}OΣ`)).toBe(true);
    expect(needsGreekLook('ΜΟΣΧΟΣ')).toBe(false);
    expect(needsGreekLook('SMITH')).toBe(false);
  });
});
