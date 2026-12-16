// The small messages at the top left of the screen, next to the side menu («Αποθηκεύτηκε», «Δεν έγινε.», a file with warnings), each with a ✕.
// Purpose: `ToastProvider` shows at most `TOAST_MAX` toasts; `useToast()` returns the function that adds one;
//   `useToastPrune()` removes the undo buttons that are no longer valid.
// Does NOT: decide what can be undone (the caller passes `undoId`) or keep toasts across a reload.
// Owner layer: renderer/shared/ui. Why: every screen reports what it did the same way (main #551).
// Covering test: test/toast.test.ts; test/support/screens-harness.ts wraps every screen test in it (the markup of the stack).
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * A button on a toast.
 * `undoId` is the action (Ιστορικό) the button undoes: when another action happens after it, the button leaves the old
 * message (before, it stayed and said «Έγινε άλλη ενέργεια μετά…»). Actions without `undoId` always stay.
 */
export interface ToastAction {
  label: string;
  fn: () => void;
  undoId?: number;
}

/**
 * `ok` = done (green, closes by itself), `warn` = done but look, `bad` = not done; the last two stay until ✕ or a button.
 */
export type ToastTone = 'ok' | 'warn' | 'bad';

/**
 * What a caller passes to `toast(...)`. With only `text` a toast is green. `text` and `title` are any renderable
 * content (string or elements); `items` = one ⚠ row for each (e.g. the warnings of a file).
 */
export interface ToastIn {
  text?: ReactNode;
  title?: ReactNode;
  tone?: ToastTone;
  items?: ReactNode[];
  actions?: ToastAction[];
}

/** What `useToast()` returns: `toast({ tone, title, text, items, actions })`. */
export type Toast = (t: ToastIn) => void;

/** A toast in the stack: what the caller passed, plus its id. */
export type ToastData = ToastIn & { id: string };

/** The most toasts on the screen together. */
export const TOAST_MAX = 3;

/**
 * Milliseconds a toast stays: 6000, or 15000 with buttons (PR 2.7, P-131: «Αναίρεση» pressed 9 s later did nothing);
 * 0 = it does not close by itself (`warn`, `bad`). The undo button leaves at the next action (`useToastPrune`).
 */
export const toastMs = (t: ToastIn): number =>
  t.tone && t.tone !== 'ok' ? 0 : (t.actions || []).length ? 15000 : 6000;

/**
 * The new toast goes last. Above `TOAST_MAX` the oldest `ok` one leaves first, else the oldest.
 * @see test/toast.test.ts
 */
export function toastAdd<T extends ToastIn>(list: T[], t: T): T[] {
  const all = [...list, t];
  while (all.length > TOAST_MAX) {
    // why: the new toast (last) is never the one to drop while an older one exists
    const green = all.slice(0, -1).findIndex((x) => (x.tone || 'ok') === 'ok');
    all.splice(Math.max(green, 0), 1);
  }
  return all;
}

/** «1 προειδοποίηση» / «N προειδοποιήσεις». */
export const warnN = (n: number): string => (n === 1 ? '1 προειδοποίηση' : `${n} προειδοποιήσεις`);

const TOAST_ICON: Record<ToastTone, string> = { ok: '✓', warn: '!', bad: '✕' };

const ToastCtx = createContext<Toast>(() => {});
const PruneCtx = createContext<(live: number) => void>(() => {});
/** Adds a toast; a no-op outside a `ToastProvider`. */
export const useToast = (): Toast => useContext(ToastCtx);
/**
 * Re-provides `useToast()` below it with the toasts that `drop` says no to removed (L3.5c: the screens' success
 * toasts of a command that became an order, see app/ScopeProvider.tsx). Every other toast goes on as before.
 */
export function ToastFilter({ drop, children }: { drop: (t: ToastIn) => boolean; children?: ReactNode }) {
  const push = useContext(ToastCtx);
  const filtered = useCallback<Toast>((t) => (drop(t) ? undefined : push(t)), [drop, push]);
  return <ToastCtx.Provider value={filtered}>{children}</ToastCtx.Provider>;
}
/** `prune(liveUndoId)`: keeps only the undo buttons of that action (and the buttons without an `undoId`). */
export const useToastPrune = (): ((live: number) => void) => useContext(PruneCtx);

/**
 * The close timer of one toast. It stops while the mouse is over the toast or the focus is inside, and goes on with
 * the time that was left. Returns `paused` (for the timer bar) and the pause switch.
 */
function useToastTimer(ms: number, close: () => void) {
  const left = useRef(ms);
  const since = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holds = useRef({ hover: false, focus: false });
  const [paused, setPaused] = useState(false);
  const start = () => {
    if (!ms || timer.current) return;
    since.current = Date.now();
    timer.current = setTimeout(close, left.current);
  };
  const stop = () => {
    if (!timer.current) return;
    clearTimeout(timer.current);
    timer.current = null;
    left.current = Math.max(0, left.current - (Date.now() - since.current));
  };
  useEffect(() => {
    start();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  const hold = (kind: 'hover' | 'focus', on: boolean) => {
    holds.current[kind] = on;
    const p = holds.current.hover || holds.current.focus;
    if (p) stop();
    else start();
    setPaused(p);
  };
  return { paused, hold };
}

/** One toast: tone stripe and icon, title, text, ⚠ list, buttons, timer bar (`ok` only) and ✕. */
export function ToastItem({ t, remove }: { t: ToastData; remove: (id: string) => void }) {
  const tone: ToastTone = t.tone || 'ok';
  const ms = toastMs(t);
  const { paused, hold } = useToastTimer(ms, () => remove(t.id));
  const items = t.items || [];
  const actions = t.actions || [];
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hover and focus only pause the close timer; the ✕ button is the control
    <div
      className={`ui-toast ui-toast--${tone}`}
      role={tone === 'bad' ? 'alert' : 'status'}
      onMouseEnter={() => hold('hover', true)}
      onMouseLeave={() => hold('hover', false)}
      onFocus={() => hold('focus', true)}
      onBlur={() => hold('focus', false)}
    >
      <span className="ui-toast__ic" aria-hidden="true">
        {TOAST_ICON[tone]}
      </span>
      <div className="ui-toast__body">
        {t.title != null && <div className="ui-toast__t">{t.title}</div>}
        {t.text != null && <div className="ui-toast__s">{t.text}</div>}
        {items.length > 0 && (
          <ul className="ui-toast__wl">
            {items.map((x, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list of warnings, never reordered
              <li key={i}>
                <span aria-hidden="true">⚠ </span>
                {x}
              </li>
            ))}
          </ul>
        )}
        {actions.length > 0 && (
          <div className="ui-toast__a">
            {actions.map((a) => (
              <button
                key={a.label}
                type="button"
                onClick={() => {
                  a.fn();
                  remove(t.id);
                }}
              >
                {a.label}
              </button>
            ))}
          </div>
        )}
        {ms > 0 && (
          <div className="ui-toast__tmr" aria-hidden="true">
            <i style={{ animationDuration: `${ms}ms`, animationPlayState: paused ? 'paused' : 'running' }} />
          </div>
        )}
      </div>
      <button type="button" className="ui-toast__x" aria-label="Κλείσιμο" onClick={() => remove(t.id)}>
        ✕
      </button>
    </div>
  );
}

/**
 * Provider and the toast stack (`aria-live="polite"`). At most `TOAST_MAX` toasts; `ok` ones close by themselves
 * (see `toastMs`), `warn` and `bad` stay until ✕ or a button; pressing a button runs it and removes the toast.
 */
export function ToastProvider({ children }: { children?: ReactNode }) {
  const [items, setItems] = useState<ToastData[]>([]);
  const remove = useCallback((id: string) => setItems((list) => list.filter((t) => t.id !== id)), []);
  const push = useCallback<Toast>((t) => {
    const id = Math.random().toString(36).slice(2);
    setItems((list) => toastAdd(list, { id, ...t }));
  }, []);
  // why: returns the same array when nothing changed, so React skips the render
  const prune = useCallback(
    (live: number) =>
      setItems((list) => {
        let changed = false;
        const next = list.map((t) => {
          const kept = (t.actions || []).filter((a) => a.undoId == null || a.undoId === live);
          if (kept.length === (t.actions || []).length) return t;
          changed = true;
          return { ...t, actions: kept };
        });
        return changed ? next : list;
      }),
    [],
  );
  return (
    <ToastCtx.Provider value={push}>
      <PruneCtx.Provider value={prune}>{children}</PruneCtx.Provider>
      <div className="ui-toasts" aria-live="polite">
        {items.map((t) => (
          <ToastItem key={t.id} t={t} remove={remove} />
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
