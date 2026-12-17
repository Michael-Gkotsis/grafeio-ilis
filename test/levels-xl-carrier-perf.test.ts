// L6.2: an Excel package of ~400 KB is cheap to open and not much bigger than the package inside.
//
// Purpose: `unwrapCarrier` of a carrier with a 400 KB package <= 400 ms (median of 5; the first call loads the zip code);
//   the file is at most 1.5 x the package + 30 KB. Limits are for this machine.
// Does NOT: check the content (test/levels-xl-carrier.test.ts).
// Why: «Πάρε…» and the 5-minute poll open such files on an Atom PC.
import { describe, expect, it } from 'vitest';
import crypto from 'crypto';
import { performance } from 'perf_hooks';
import { carrierBook } from '../src/main/excelCarrier';
import { unwrapCarrier } from '../src/main/features/org/xlTake';
import { makePack } from '../src/main/features/org/packs';
import { carrierCells } from '../src/core/org/xlCarrier';
import { emptyState } from '../src/core/model/state';
import type { PackMeta } from '../src/core/org';

const office = { id: 'a', level: 'company' as const, name: 'Λόχος' };
const meta: PackMeta = {
  v: 1,
  from: office,
  to: { ...office, id: 'b' },
  at: '2026-12-09T10:00:00',
  schema: 3,
  appVersion: 't',
};

describe('Excel package of a 400 KB package', () => {
  it('opens fast and stays small', async () => {
    // a database does not compress much; random bytes are the worst case
    const gil = makePack(meta, crypto.randomBytes(400 * 1024));
    const cells = carrierCells(gil.toString('base64'), crypto.createHash('sha1').update(gil).digest('hex'), {
      from: 'a',
      to: 'b',
      at: meta.at,
    });
    const book = await carrierBook({ s: emptyState(), date: '2026-12-09', name: 'Λόχος', lines: [], days: [], cells });
    expect(book.length).toBeLessThanOrEqual(gil.length * 1.5 + 30 * 1024);
    const times: number[] = [];
    for (let i = 0; i < 5; i++) {
      const a = performance.now();
      const u = await unwrapCarrier(book);
      times.push(performance.now() - a);
      expect(u.ok && u.bytes.length).toBe(gil.length);
    }
    const median = [...times].sort((x, y) => x - y)[2];
    console.log(
      `xl carrier: package ${gil.length} B, book ${book.length} B, take ${median.toFixed(0)} ms (all ${times.map((t) => t.toFixed(0)).join('/')})`,
    );
    expect(median).toBeLessThanOrEqual(400);
  });
});
