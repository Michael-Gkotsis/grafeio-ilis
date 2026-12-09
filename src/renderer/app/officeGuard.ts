// The guard in front of `window.api` while a child office is shown (Office levels PR 1.4).
//
// Purpose: `installGuard()` replaces every method of the api object that is not on the allow-list (`GUARD` in
//   scopeModel.ts) with one that never reaches main and answers in the shape the method normally returns
//   (`{ ok: false, error: READ_ONLY }` for a command, an export, a preview or a dialog; `[]`, `{}`, `null` or nothing for
//   the others), and returns the function that puts the real methods back. The screens then show the sentence in place of
//   the own office's paper or data.
// Does NOT: decide which screens show (shown.ts) or build the copy store (scopeStore.ts).
// Owner layer: renderer/app. Why this way: about a hundred call sites read `window.api.x(...)` directly, so a context
//   with another api would need every one changed. `window.api` itself is read-only under Electron's contextBridge, so it
//   is NOT replaced: the METHODS are patched in place and put back in the same order. If one assignment does not stick
//   (a frozen object), everything is put back and `null` is returned: the caller then stays on the own office (fail closed).
// Allow-list (pass): `orgRead` (the org file), `orgMirror` and `orgRows` (the copies of the offices below, never the own
//   data), `onBusy` (Excel busy flag), the `upd*` calls and `onUpdate` (program update, no office data). Everything else is
//   blocked: unknown methods too, so a new channel is closed until someone decides.
// Covering test: test/levels-scope.test.ts.
import type { Api } from '../../shared/api';
import { GUARD, guardAnswer, type GuardKind } from './scopeModel';

/** How the blocked method of this kind behaves (an event method returns an unsubscribe function). */
const blocked = (kind: GuardKind) => (kind === 'unsub' ? () => () => {} : async () => guardAnswer(kind));

/**
 * Closes `api` for the own office's data.
 * @param api - the object to patch (default `window.api`)
 * @returns the function that restores the real methods, or `null` when the object could not be patched
 */
export function installGuard(api: Api = window.api): (() => void) | null {
  const target = api as unknown as Record<string, unknown>;
  const saved: [string, unknown][] = [];
  const restore = () => {
    for (const [name, fn] of saved.reverse()) {
      try {
        target[name] = fn;
      } catch {
        // the assignment never stuck on a frozen object, so there is nothing to put back
      }
    }
    saved.length = 0;
  };
  try {
    for (const name of Object.keys(target)) {
      const kind = (GUARD as Record<string, GuardKind | undefined>)[name] ?? 'fail';
      const real = target[name];
      if (kind === 'pass' || typeof real !== 'function') continue;
      saved.push([name, real]);
      target[name] = blocked(kind);
      if (target[name] === real) throw new Error('read-only api');
    }
  } catch {
    restore();
    return null;
  }
  return restore;
}
