// Setup file of the `fast-shared` project only (vitest.workspace.mjs).
//
// Purpose: the files of that project share one module graph per worker thread, so module state that code under test
//   sets stays for the next file. Vitest runs a setup file again before every test file, so this puts the ambient
//   state back to what a fresh import has: Athens clock with no minute fix, no namesakes, unit kind «Ίλη». The store
//   and `personMap` set these while a test runs (src/core/ambient.ts).
// Does NOT: reset any other module state; a file that sets other state runs isolated (rule in vitest.workspace.mjs).
// Owner layer: test support only.
// Covering test: every file of the `fast-shared` project (a missed reset shows as a failure in a shuffled run).
import { applyAmbient } from '../../src/core/ambient';
import type { AppState } from '../../src/core/model/state';

// Empty settings give the defaults: the clock and unit setters read only optional fields.
const FRESH = { settings: {}, people: [] } as unknown as Pick<AppState, 'settings' | 'people'>;
applyAmbient(FRESH, ['namesakes', 'clock', 'unit']);
