// The next-step banner: what the screen needs now, in one sentence, with the one button for it.
// Purpose: `NextStep` is a soft colour block with a round sign, a title, an optional helper line and the buttons
//   («Λείπουν 2 θέσεις» + «Συμπλήρωσε αυτόματα»). It changes with the state of the screen (UX v2, plan section 8).
// Does NOT: decide the state (the screen passes `tone`, `title` and the buttons), hide itself, or replace `Alert`
//   (an `Alert` is a note inside a form; the banner is the one place of the screen where the next action is).
// Owner layer: renderer/shared/ui. Why: every daily screen shows the same banner, so the person finds the next step in
//   the same place (rule R3).
// Colour: the sign never carries the meaning alone: `!`, `i` and `✓` are drawn, and the title says it in words.
// Covering test: test/ux-shared-parts.test.ts, test/contrast.test.ts.
import type { ReactNode } from 'react';
import { cx } from '../lib/cx';

/** The tones of the banner: something to do (`warn`), something wrong (`bad`), a fact (`info`), all done (`ok`). */
export type NextStepTone = 'warn' | 'bad' | 'info' | 'ok';

/** Props of `NextStep`. */
export interface NextStepProps {
  tone?: NextStepTone;
  /** One short sentence: the state of the screen («Λείπουν 2 θέσεις από τις 103»). */
  title: ReactNode;
  /** One helper line: what the button does, or why. */
  children?: ReactNode;
  /** The buttons, at the right: the first is the main one (a `Button` with the default variant). */
  actions?: ReactNode;
  /** A list or longer text under the row, in the full width of the block («Το αρχείο άλλαξε» and its lines). */
  details?: ReactNode;
  className?: string;
}

const SIGN: Record<NextStepTone, string> = { warn: '!', bad: '!', info: 'i', ok: '✓' };

/** `<div class="next-step next-step--tone">`; a `bad` banner is read out at once, the others politely. */
export function NextStep({ tone = 'warn', title, children, actions, details, className }: NextStepProps) {
  return (
    <div className={cx('next-step', 'next-step--' + tone, className)} role={tone === 'bad' ? 'alert' : 'status'}>
      <span className="next-step__sign" aria-hidden="true">
        {SIGN[tone]}
      </span>
      <div className="next-step__text">
        <p className="next-step__title">{title}</p>
        {children ? <p className="next-step__sub">{children}</p> : null}
      </div>
      {actions ? <div className="next-step__acts">{actions}</div> : null}
      {details ? <div className="next-step__more">{details}</div> : null}
    </div>
  );
}
