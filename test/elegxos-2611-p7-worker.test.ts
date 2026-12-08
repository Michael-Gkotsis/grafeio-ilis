// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Έλεγχος 25/11 (Π7): η βαριά δουλειά της Αντιστοίχισης περνά από το νήμα των Excel (offload.ts), ώστε ένα μεγάλο αρχείο
// άλλης μονάδας να μην παγώνει το παράθυρο. list:model στο αρχείο 1,3 MB: ~0,5 s σε γρήγορο PC, ~3 s στο Atom.
// (rewrite: οι χειριστές είναι στο main/features/forms/tplIpc.ts, οι συναρτήσεις του νήματος στο main/shared/worker/host.ts)
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';

const src = (f: string) => fs.readFileSync(path.join(__dirname, '..', 'src', 'main', f), 'utf8');
// ο χειριστής ξεκινά στη γραμμή handle('<κανάλι>' και τελειώνει στον επόμενο χειριστή
const handler = (ipc: string, ch: string) => { const i = ipc.indexOf("handle('" + ch + "'"); if (i < 0) return ''; const j = ipc.indexOf("\n  handle('", i + 1); return ipc.slice(i, j < 0 ? undefined : j); };

describe('Αντιστοίχιση: στο νήμα των Excel', () => {
  const ipc = src('features/forms/tplIpc.ts'), worker = src('shared/worker/host.ts');
  for (const [ch, fn] of [['tplModel', 'tplModel'], ['tplTry', 'tplTry'], ['listModel', 'listModel'], ['listTry', 'listTry']]) {
    it(ch + ' → off(\'' + fn + '\')', () => {
      expect(handler(ipc, ch)).toMatch(new RegExp("off\\(\\s*'" + fn + "'"));
      expect(worker).toMatch(new RegExp('\\n\\s+' + fn + ': async'));
    });
  }
});
