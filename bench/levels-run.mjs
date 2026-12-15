// Runs the office-levels baseline (`bench/levels-size.ts`) with Electron 22's own Node 16, so the numbers match the target PC.
//
// Purpose: bundle with esbuild (node16, `electron` external), then spawn Electron with ELECTRON_RUN_AS_NODE=1 and `--expose-gc`.
// Does NOT: measure anything itself. `--node` runs the plain `node` of this PC instead. Other arguments go to the bench.
// Owner layer: bench (dev only). Works on Windows: no `VAR=1 cmd` syntax, the env is set here.
// Why: heap and timing differ between Node versions; the plan's budgets are for Electron 22 (Node 16.17).
// Covering test: none.
import { spawnSync } from 'child_process';
import { createRequire } from 'module';
import path from 'path';
import { build } from 'esbuild';

const require = createRequire(path.resolve('package.json'));
const args = process.argv.slice(2);
const plain = args.includes('--node');
const rest = args.filter((a) => a !== '--node');
const outfile = path.resolve('dist/bench-levels.js');

await build({
  entryPoints: ['bench/levels-size.ts'],
  bundle: true,
  platform: 'node',
  target: 'node16',
  outfile,
  logLevel: 'warning',
  external: ['electron'],
});

const bin = plain ? process.execPath : require('electron');
const env = plain ? process.env : { ...process.env, ELECTRON_RUN_AS_NODE: '1' };
const run = (flags) => spawnSync(bin, [...flags, outfile, ...rest], { env, stdio: 'inherit' });
let result = run(['--expose-gc']);
if (result.error || result.status === 9) {
  console.error('--expose-gc was refused: running without it (heap numbers are rough).');
  result = run([]);
}
process.exit(result.status ?? 1);
