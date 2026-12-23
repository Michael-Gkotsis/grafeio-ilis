// «Ατομική καρτέλα», the paper as data: the app's own numbers, the private rows, closed sections, an empty person.
import { describe, expect, it } from 'vitest';
import { CADRE_PRIVATE, SOLDIER_PRIVATE, cardDoc, cardMenu, defaultPick, type CardBlock } from '../src/core/card';
import { rangeStats } from '../src/core/duty/dutyStats';
import { capsOk, fakeState } from './fixtures';
import { allPick, docOf, richState, SECRETS, startPick, TODAY } from './support/card-world';

const P = { k: 'p' as const, id: 1 };
const C = { k: 'c' as const, id: 'c1' };

const texts = (blocks: CardBlock[]): string[] =>
  blocks.flatMap((b) => {
    if (b.t === 'sec') return [b.title, b.right ?? ''];
    if (b.t === 'kv') return b.pairs.flat();
    if (b.t === 'wide') return [b.label, b.text];
    if (b.t === 'none') return [b.text];
    return [...b.cols.map((c) => c.head), ...[...b.rows, b.totalRow ?? []].flat().map(String)];
  });

const titles = (blocks: CardBlock[]) => blocks.flatMap((b) => (b.t === 'sec' ? [b.title] : []));

describe('person card: the menu and the paper', () => {
  it('lists the sections of a full soldier in paper order, private rows apart and not ticked', () => {
    const s = richState();
    const menu = cardMenu(s, P, { k: 'all' }, TODAY);
    expect(menu.sections.map((x) => x.id)).toEqual([
      'info',
      'priv',
      'leave',
      'duty',
      'pun',
      'med',
      'moves',
      'notes',
      'sig',
    ]);
    const ids = menu.sections.flatMap((x) => x.private.map((i) => i.id));
    expect([...ids].sort()).toEqual([...SOLDIER_PRIVATE].sort());
    const start = defaultPick(menu, { k: 'all' });
    expect(start.private).toEqual([]);
    expect(start.items).not.toContain('info.own:f1');
  });

  it('writes no private value unless its row is ticked, and ignores a private id among the ordinary ones', () => {
    const s = richState();
    const start = startPick(s, P);
    const sneaky = { ...start, items: [...start.items, ...SOLDIER_PRIVATE] };
    const plain = texts(docOf(s, P, sneaky).blocks).join('\n');
    const all = texts(docOf(s, P, allPick(s, P)).blocks).join('\n');
    for (const v of [...Object.values(SECRETS), 'ΓΡΙΠΗ ΔΟΚΙΜΗΣ']) {
      expect(plain).not.toContain(v.toUpperCase());
      expect(all).toContain(v.toUpperCase());
    }
    const one = texts(docOf(s, P, { ...start, private: ['priv.amka'] }).blocks).join('\n');
    expect(one).toContain(SECRETS.amka);
    expect(one).not.toContain(SECRETS.iban);
    expect(CADRE_PRIVATE.every((id) => SOLDIER_PRIVATE.includes(id) || id.startsWith('priv.'))).toBe(true);
  });

  it('gives an ΕΠΟΠ no months of θητεία, no ΕΣΣΟ discharge and no common limit', () => {
    const s = richState();
    s.settings = { ...s.settings, mode: 'unit' };
    const words = () => texts(docOf(s, P, startPick(s, P)).blocks);
    expect(words()).toContain('ΘΗΤΕΙΑ');
    expect(words()).toContain('ΚΟΙΝΟ ΟΡΙΟ');
    s.people = s.people.map((p) => (p.id === P.id ? { ...p, leaveSet: 'pro' } : p));
    for (const w of ['ΘΗΤΕΙΑ', 'ΑΠΟΛΥΣΗ', 'ΚΟΙΝΟ ΟΡΙΟ']) expect(words()).not.toContain(w);
    expect(words()).toContain('ΔΙΚΑΙΟΥΤΑΙ');
  });

  it('writes the remark of a sick leave only with the private «Ιατρικά»', () => {
    const s = richState();
    s.statuses.push({ id: 'x', pid: 1, type: 'SICK', from: '2026-06-01', to: '2026-06-03', note: 'ΚΑΤΑΓΜΑ' });
    s.cadreAbs = [{ id: 'y', cid: 'c1', kind: 'an', from: '2026-06-01', to: '2026-06-03', note: 'ΚΑΤΑΓΜΑ' }];
    for (const who of [P, C]) {
      const start = startPick(s, who);
      expect(texts(docOf(s, who, start).blocks)).toContain('01/06/2026');
      expect(texts(docOf(s, who, start).blocks)).not.toContain('ΚΑΤΑΓΜΑ');
      expect(texts(docOf(s, who, { ...start, private: ['med.list'] }).blocks)).toContain('ΚΑΤΑΓΜΑ');
    }
  });

  it('counts the duties as the app does', () => {
    const s = richState();
    const doc = docOf(s, P, allPick(s, P));
    const sec = doc.blocks.find((b) => b.t === 'sec' && b.title === 'ΥΠΗΡΕΣΙΕΣ') as { right: string };
    const st = rangeStats(s, '0001-01-01', '9999-12-31', true).get(1)!;
    expect(sec.right).toContain('ΣΥΝΟΛΟ ' + st.total + ',');
    const days = doc.blocks.filter((b) => b.t === 'table' && b.cols[0].head === 'ΜΕΡΑ' && b.cols.length === 6);
    const rows = days.flatMap((b) => (b as { rows: string[][] }).rows);
    expect(rows.flatMap((r) => [r[0], r[2], r[4]]).filter(Boolean)).toHaveLength(150);
  });

  it('keeps every word in capitals (ordinals keep their small ending) and dates dd/mm/yyyy', () => {
    const s = richState();
    s.people[0].spec = '9η';
    for (const who of [P, C]) {
      const doc = docOf(s, who, allPick(s, who));
      const all = [doc.title, doc.name, doc.sub, ...texts(doc.blocks)];
      expect(all.filter((t) => !capsOk(t.replace(/[ΣΘ]\d+[αβγ]/g, '')))).toEqual([]);
      expect(all.join(' ')).not.toMatch(/\d{4}-\d{2}-\d{2}/);
      if (who === P) expect(doc.name).toContain('(9η)');
    }
  });

  it('gives an empty soldier a short paper: no list but «Ποινές», empty private rows marked', () => {
    const s = fakeState(2);
    Object.assign(s.people[1], { phone: '', si: '', room: null, essos: '', asm: '' });
    const who = { k: 'p' as const, id: 2 };
    const menu = cardMenu(s, who, { k: 'all' }, TODAY);
    expect(menu.sections.find((x) => x.id === 'priv')!.private.every((i) => i.empty)).toBe(true);
    const doc = cardDoc(s, who, defaultPick(menu, { k: 'all' }), TODAY);
    expect(titles(doc.blocks)).toContain('ΠΟΙΝΕΣ');
    expect(titles(doc.blocks)).not.toContain('ΥΠΗΡΕΣΙΕΣ');
    expect(texts(doc.blocks)).toContain('ΚΑΜΙΑ');
  });

  it('leaves out closed sections from the window and the paper', () => {
    const s = richState();
    const closed = ['leave', 'duty', 'sig'];
    const menu = cardMenu(s, P, { k: 'all' }, TODAY, closed);
    expect(menu.sections.map((x) => x.id)).not.toEqual(expect.arrayContaining(closed));
    const doc = cardDoc(s, P, { ...allPick(s, P), closed }, TODAY);
    expect(titles(doc.blocks)).not.toContain('ΥΠΗΡΕΣΙΕΣ');
    expect(doc.signed).toBe(false);
  });

  it('a span keeps only what touches it', () => {
    const s = richState();
    const range = { k: 'span' as const, from: '2026-03-01', to: '2026-03-31' };
    const doc = docOf(s, P, allPick(s, P, range));
    const punished = texts(doc.blocks);
    expect(punished).toContain('ΦΥΛΑΚΙΣΗ');
    expect(punished).toContain('ΚΑΝΟΝΙΚΗ');
    expect(punished).not.toContain('ΚΑ');
    expect(punished.join(' ')).not.toContain('04/04/2026');
  });

  it('gives the cadre card its own sections', () => {
    const s = richState();
    const ids = cardMenu(s, C, { k: 'all' }, TODAY).sections.map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(['info', 'priv', 'leave', 'pun', 'med', 'sig']));
    expect(docOf(s, C, allPick(s, C)).title).toBe('ΑΤΟΜΙΚΗ ΚΑΡΤΕΛΑ ΣΤΕΛΕΧΟΥΣ');
  });
});
