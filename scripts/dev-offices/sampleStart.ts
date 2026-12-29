// The sample jobs of the start window: the queue, the checks before a job and the child process.
//
// Purpose: `makeSampleJobs` (queue of jobs) and `emptyFolders` (which offices can get sample data).
// Does NOT: make the data (sample.ts, in the child process) or draw anything.
// Owner layer: scripts (dev tool only).
// Why: an office is filled only when it is closed and empty, checked again right before the job.
// Covering test: test/dev-offices-sample.test.ts (rules); the processes are tried on the unpacked package.
import { execFile } from 'child_process';
import path from 'path';
import { today } from '../../src/core/lib/dates';
import { isEmptyOffice } from './empty';
import { headerLines, kindOfName } from './sampleKind';
import { makeJobs, type Jobs } from './jobs';
import { chainNames, isOpen, listOffices, officeDir, takeSlot } from './offices';
import type { SampleInput } from './sample';

export interface SampleEnv {
  root: string;
  wasm: string;
  /** The bundled sampleJob.js. */
  script: string;
  appVersion: string;
  /** A job failed: the office name and the Greek reason. */
  failed(name: string, error: string): void;
  idle(): void;
}

/** The folders of the closed, empty «Λόχος / Ίλη» offices that no job holds. */
export async function emptyFolders(root: string, wasm: string, jobs: Pick<Jobs, 'busy'>): Promise<string[]> {
  const found = await Promise.all(
    listOffices(root)
      .filter((o) => o.tier === 30 && !o.open && !jobs.busy(o.folder))
      .map(async (o) => ((await isEmptyOffice(o.dir, wasm)) ? o.folder : null)),
  );
  return found.filter((f): f is string => f !== null);
}

/** Runs the child process and returns its reason, or null when it worked. */
function child(script: string, input: SampleInput): Promise<string | null> {
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      [script, JSON.stringify(input)],
      { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, maxBuffer: 8 * 1024 * 1024 },
      (error, stdout) => {
        try {
          const last = JSON.parse(stdout.trim().split('\n').pop() ?? '') as { ok: boolean; error?: string };
          resolve(last.ok ? null : (last.error ?? 'Άγνωστο σφάλμα.'));
        } catch {
          resolve(error?.message ?? 'Άγνωστο σφάλμα.');
        }
      },
    );
  });
}

export function makeSampleJobs(env: SampleEnv): Jobs {
  const run = async (folder: string): Promise<void> => {
    const dir = officeDir(env.root, folder);
    const name = listOffices(env.root).find((o) => o.folder === folder)?.name ?? folder;
    if (!dir) return;
    try {
      // again right before the job: the office may have been opened or filled while it waited
      if (isOpen(dir) || !(await isEmptyOffice(dir, env.wasm))) return;
      const slot = takeSlot(env.root, folder);
      if (slot === null) return;
      const names = chainNames(env.root, folder);
      const input: SampleInput = {
        dir: path.resolve(dir),
        today: today(),
        slot,
        lines: headerLines(names),
        kind: kindOfName(name),
        wasm: env.wasm,
        appVersion: env.appVersion,
      };
      const error = await child(env.script, input);
      if (error) env.failed(name, error);
    } catch (e) {
      env.failed(name, e instanceof Error ? e.message : String(e));
    }
  };
  return makeJobs(2, run, env.idle);
}
