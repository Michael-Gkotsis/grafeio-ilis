// The «Το χαρτί» dock: the name of the paper, if it is ready, and the buttons that make it.
// Purpose: `PaperDock` is a rounded bar that stays at the bottom of a screen that makes a paper (ΦΡΟΥΡΑ, Εξοδούχοι, ΗΚΑΙ…).
//   It says «Το χαρτί: <όνομα>» and the state of the paper in words («Θα βγει με 2 κενές θέσεις»); the buttons are the
//   children (`ExportDock` of widgets/export puts «Δες το χαρτί», «Εκτύπωση», «Αποθήκευση σε Excel» in it).
// Does NOT: make the paper (the buttons do) or know the export context (that stays in widgets/export).
// Owner layer: renderer/shared/ui. Why: the three buttons are the same on every screen that makes a paper (rule R3),
//   and the bar stays in view while a long list scrolls under it.
// Covering test: test/ux-shared-parts.test.ts, test/contrast.test.ts.
import type { ReactNode } from 'react';
import { cx } from '../lib/cx';

/** Props of `PaperDock`. */
export interface PaperDockProps {
  /** The name of the paper with its day («ΦΡΟΥΡΑ Σάβ 05/12»). */
  title: ReactNode;
  /** The state of the paper in words («Θα βγει με 2 κενές θέσεις», «2 έξοδοι · 1 ΔΝ · 174 μένουν»). */
  status?: ReactNode;
  /** Colours the state; the words mean the same without it. */
  tone?: 'ok' | 'warn' | 'bad';
  /** The buttons. */
  children?: ReactNode;
  className?: string;
}

/** `<section class="paper-dock" aria-label="Το χαρτί">`. */
export function PaperDock({ title, status, tone, children, className }: PaperDockProps) {
  return (
    <section className={cx('paper-dock', className)} aria-label="Το χαρτί">
      <div className="paper-dock__text">
        <b className="paper-dock__title">Το χαρτί: {title}</b>
        {status ? <span className={cx('paper-dock__state', tone && 'is-' + tone)}>{status}</span> : null}
      </div>
      <div className="paper-dock__acts">{children}</div>
    </section>
  );
}
