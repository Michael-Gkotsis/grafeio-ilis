import { describe, expect, it } from 'vitest';
import type { OrgFile } from '../src/core/org';
import type { JoinedPart } from '../src/core/model/joined';
import { nodeIds, officeFinder, officeNodes, type OfficeNode } from '../src/core/org/officeNodes';

const org = {
  self: { id: 'T', name: 'Ταξιαρχία', level: 'brigade' },
  children: [
    { id: 'A', name: 'Μονάδα Α', level: 'unit' },
    { id: 'B', name: 'Μονάδα Β', level: 'unit' },
  ],
  below: [
    { id: 'A1', name: '1η', level: 'company', up: 'A', via: 'A' },
    { id: 'A2', name: '2η', level: 'company', up: 'A', via: 'A' },
    { id: 'A1a', name: 'Διμοιρία', level: 'company', up: 'A1', via: 'A' },
    { id: 'X', name: 'χωρίς γονέα', level: 'company', up: 'gone', via: 'A' },
    { id: 'L1', name: 'κύκλος', level: 'company', up: 'L2', via: 'B' },
    { id: 'L2', name: 'κύκλος', level: 'company', up: 'L1', via: 'B' },
  ],
} as unknown as OrgFile;
const shape = (n: OfficeNode): unknown => (n.below.length ? { [n.id]: n.below.map(shape) } : n.id);

describe('the offices of a total', () => {
  it('are the own office, then each child with the offices under it, in the order of the file', () => {
    expect(officeNodes(org, true).map(shape)).toEqual(['T', { A: [{ A1: ['A1a'] }, 'A2'] }, 'B']);
    expect(officeNodes(org, true)[0].self).toBe(true);
    expect(officeNodes(org, false).map((n) => n.id)).toEqual(['A', 'B']);
  });
  it('of one child are the child alone and the offices one step under it', () => {
    const nodes = officeNodes(org, true, 'A');
    expect(nodes.map(shape)).toEqual(['A', { A1: ['A1a'] }, 'A2']);
    expect(nodes.map((n) => !!n.only)).toEqual([true, false, false]);
    expect(officeNodes(org, true, 'gone')).toEqual([]);
  });
  it('gives every office of a line', () => {
    expect(nodeIds(officeNodes(org, false)[0])).toEqual(['A', 'A1', 'A1a', 'A2']);
  });
});

describe('the office of a person of a joined state', () => {
  const part = (id: string, slot: number, own?: true) =>
    ({ id, name: id, slot, hkTime: '08:00', ...(own && { own }) }) as JoinedPart; // the finder reads no more
  const f = officeFinder({
    parts: [part('T', -1, true), part('A', 0), part('A1', 100)],
    cadreFixed: {},
    svcAway: false,
    seats: {},
  });
  it('comes from the slot of the number', () => {
    expect([5, 1_000_005, 101_000_007, -1_000_005, 9_000_001].map(f.ofPid)).toEqual(['T', 'A', 'A1', 'A', '']);
  });
  it('comes from the prefix of the cadre id', () => {
    expect(['c1', 'A:c1', 'A1:c1'].map(f.ofCid)).toEqual(['T', 'A', 'A1']);
  });
});
