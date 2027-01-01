// The one rule of a condition on a value (core/conds/valueRule.ts): every question, the edge days, Greek letters.
import { describe, expect, it } from 'vitest';
import {
  readRule,
  ruleMatch,
  ruleOps,
  ruleReady,
  ruleText,
  type RuleValue,
  type ValueRule,
  type ValueType,
} from '../src/core/conds/valueRule';

const D = '2026-12-16';
const ok = (t: ValueType, r: ValueRule, v: RuleValue) => ruleMatch(t, r, v, D);

describe('ruleMatch', () => {
  it('text: contains with no accents and no capitals; set and empty', () => {
    expect(ok('text', { op: 'has', a: 'αθηνα' }, 'Οδός Αθήνας 3')).toBe(true);
    expect(ok('text', { op: 'has', a: 'Πάτρα' }, 'Οδός Αθήνας 3')).toBe(false);
    expect(ok('text', { op: 'has', a: 'α' }, '')).toBe(false);
    expect(ok('text', { op: 'set' }, 'x')).toBe(true);
    expect(ok('text', { op: 'empty' }, null)).toBe(true);
  });
  it('num and time: from, to, between with both ends in (also written the other way round)', () => {
    expect(ok('num', { op: 'min', a: '1,75' }, 1.75)).toBe(true);
    expect(ok('num', { op: 'max', a: '1,75' }, 1.76)).toBe(false);
    expect(ok('num', { op: 'between', a: '3', b: '5' }, 3)).toBe(true);
    expect(ok('num', { op: 'between', a: '5', b: '3' }, 5)).toBe(true);
    expect(ok('num', { op: 'between', a: '3', b: '5' }, 6)).toBe(false);
    expect(ok('num', { op: 'min', a: '0' }, null)).toBe(false);
    expect(ok('time', { op: 'between', a: '08:00', b: '12:00' }, '12:00')).toBe(true);
    expect(ok('time', { op: 'max', a: '07:59' }, '08:00')).toBe(false);
  });
  it('date: before and after leave the day out; next and past count from the day of the paper', () => {
    expect(ok('date', { op: 'before', a: D }, D)).toBe(false);
    expect(ok('date', { op: 'after', a: D }, '2026-12-17')).toBe(true);
    expect(ok('date', { op: 'between', a: D, b: '2026-12-20' }, '2026-12-20')).toBe(true);
    expect(ok('date', { op: 'next', n: 30 }, D)).toBe(true);
    expect(ok('date', { op: 'next', n: 30 }, '2027-01-15')).toBe(true);
    expect(ok('date', { op: 'next', n: 30 }, '2027-01-16')).toBe(false);
    expect(ok('date', { op: 'next', n: 30 }, '2026-12-15')).toBe(false);
    expect(ok('date', { op: 'past' }, '2026-12-15')).toBe(true);
    expect(ok('date', { op: 'past' }, D)).toBe(false);
  });
  it('yes: «Όχι» only when written', () => {
    expect(ok('yes', { op: 'yes' }, '1')).toBe(true);
    expect(ok('yes', { op: 'no' }, '0')).toBe(true);
    expect(ok('yes', { op: 'no' }, '')).toBe(false);
    expect(ok('yes', { op: 'empty' }, '')).toBe(true);
  });
  it('choice: any, all, none; a man with no value passes only «none» and «empty»', () => {
    const held = ['Γ', 'Γ+Ε'];
    expect(ok('choice', { op: 'any', v: ['γ', 'Δ'] }, held)).toBe(true);
    expect(ok('choice', { op: 'all', v: ['Γ', 'Δ'] }, held)).toBe(false);
    expect(ok('choice', { op: 'all', v: ['Γ', 'Γ+Ε'] }, held)).toBe(true);
    expect(ok('choice', { op: 'none', v: ['Δ'] }, held)).toBe(true);
    expect(ok('choice', { op: 'none', v: ['Γ'] }, held)).toBe(false);
    expect(ok('choice', { op: 'none', v: ['Γ'] }, [])).toBe(true);
    expect(ok('choice', { op: 'any', v: ['Γ'] }, [])).toBe(false);
    expect(ok('choice', { op: 'empty' }, [])).toBe(true);
  });
  it('a rule with no value yet cuts nobody', () => {
    const unready: [ValueType, ValueRule][] = [
      ['choice', { op: 'any', v: [] }],
      ['text', { op: 'has', a: ' ' }],
      ['num', { op: 'min', a: '1,' }],
      ['date', { op: 'between', a: D }],
      ['date', { op: 'next' }],
    ];
    for (const [t, r] of unready) {
      expect(ruleReady(t, r)).toBe(false);
      expect(ok(t, r, null)).toBe(true);
      expect(ruleText(t, r)).toBe('');
    }
  });
});

describe('readRule and ruleText', () => {
  it('never throws and drops junk', () => {
    for (const x of [null, 1, 'x', {}, { op: 'nope' }]) expect(readRule(x)).toBeNull();
    expect(readRule({ op: 'any', v: ['Α', 3, ''], a: 2, n: 'x', zz: 1 })).toEqual({ op: 'any', v: ['Α'] });
  });
  it('says the rule in Greek', () => {
    expect(ruleText('date', { op: 'before', a: D })).toBe('πριν από 16/12/2026');
    expect(ruleText('num', { op: 'between', a: '3', b: '5' })).toBe('από 3 ως 5');
    expect(ruleText('choice', { op: 'any', v: ['Γ', 'Δ'] })).toBe('Γ ή Δ');
    expect(ruleText('date', { op: 'next', n: 30 })).toBe('στις επόμενες 30 μέρες');
    expect(ruleOps('yes')).toEqual(['yes', 'no', 'set', 'empty']);
  });
});
