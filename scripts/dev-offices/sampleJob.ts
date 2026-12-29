// The child process of «Βάλε δείγμα»: makes the sample data of one office from one JSON argument.
//
// Purpose: runs `makeSample` and prints one JSON line, `{ ok: true }` or `{ ok: false, error }`.
// Does NOT: open windows.
// Owner layer: scripts (dev tool only).
// Why: it runs with `ELECTRON_RUN_AS_NODE`, so the window does not freeze and the app core keeps its own module state.
// Covering test: test/dev-offices-sample.test.ts (makeSample); the process is tried on the unpacked package.
import { makeSample, type SampleInput } from './sample';

async function main(): Promise<void> {
  const report = await makeSample(JSON.parse(process.argv[2]) as SampleInput);
  if (report.skipped.length) console.error('skipped:', report.skipped.join('\n'));
  console.log(JSON.stringify({ ok: true, ...report }));
}

main().catch((e: unknown) => {
  console.log(JSON.stringify({ ok: false, error: e instanceof Error ? e.message : String(e) }));
  process.exitCode = 1;
});
