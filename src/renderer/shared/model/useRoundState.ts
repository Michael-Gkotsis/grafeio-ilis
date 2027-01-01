// `orgRoundState` after the first paint: what this PC remembers about the rounds of the shared folder.
//
// Purpose: `useRoundState(enabled, key)` gives the state; empty while it loads, when `enabled` is false or when main refused.
// Does NOT: decide the words (core/org/roundState.ts) or call anything on a PC with no shared folder.
// Owner layer: renderer/shared/model (used by pages/exchange and pages/today). Why: asked again when `key` changes, when main
//   says something changed (`onRemote`: a folder went away or came back) and each minute, for the «last good time».
// Covering test: test/exchange-stop-ui.test.ts.
import { useEffect, useState } from 'react';
import type { RoundState } from '../../../core/org';

const EMPTY: RoundState = {};

/** The state while `enabled`. */
export function useRoundState(enabled: boolean, key?: unknown): RoundState {
  const [state, setState] = useState<RoundState>(EMPTY);
  useEffect(() => {
    if (!enabled) return setState(EMPTY);
    let live = true;
    const read = async () => {
      try {
        const r = await window.api.orgRoundState();
        if (live) setState(r.ok ? r.state : EMPTY);
      } catch {
        if (live) setState(EMPTY); // an old preload: no line, no job
      }
    };
    const first = setTimeout(() => void read(), 0);
    const each = setInterval(() => void read(), 60_000);
    const off = window.api.onRemote?.(() => void read());
    return () => {
      live = false;
      clearTimeout(first);
      clearInterval(each);
      off?.();
    };
  }, [enabled, key]);
  return state;
}
