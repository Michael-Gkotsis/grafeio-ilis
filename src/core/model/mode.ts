// Training centre or unit mode («Λειτουργία», Ρυθμίσεις).
//
// Purpose: `isUnit`, the one test of the mode that core rules read.
// Does NOT: hold the unit-mode rules (ΕΣΣΟ discharge, strength moves): those are in src/shared/mode.ts (main's file,
//   moved into core after the port of main).
// Owner layer: core/model; imports only types from src/core.
// Why: @decision Michael 13/11: a training centre has one ΕΣΣΟ at a time, a unit a constant flow from many ΕΣΣΟ.
//   Missing = centre, so whoever does not change it sees no difference.
// Covering tests: test/unit-mode.test.ts.
import type { Settings } from './settings';

/** True only in unit mode; a missing setting or missing settings read as training centre. */
export const isUnit = (st?: Pick<Settings, 'mode'> | null): boolean => st?.mode === 'unit';
