// What the main process loads when the app starts.
//
// Purpose: ExcelJS (0.5 MB of code and about 2 MB with its packages) is in `excel.js`, which main loads on first use.
//   One static import of `excelKit.ts` from a file that main reads at start puts all of it back into `main.js`.
import { build } from 'esbuild';
import { expect, test } from 'vitest';

test('the main bundle has no ExcelJS in it', async () => {
  const r = await build({
    entryPoints: ['src/main/main.ts'],
    outfile: 'main.js',
    bundle: true,
    write: false,
    metafile: true,
    platform: 'node',
    target: 'node16',
    external: ['electron'],
    logLevel: 'silent',
  });
  const inputs = Object.keys(Object.values(r.metafile.outputs)[0].inputs);
  expect(inputs.length).toBeGreaterThan(100);
  expect(inputs.filter((f) => f.includes('node_modules/exceljs/'))).toEqual([]);
});
