// The numbered steps of a job; the names of buttons and pages («…») in bold.
// Purpose: `StepList` (the steps) and `Named` (one line), for the task page and the steps card.
// Does NOT: split a job body (help/view.ts `jobSteps` does).
// Owner layer: renderer/features/help-steps. Why: the page and the card draw the same lines.
// Covering test: test/help-screen.test.ts.
import { Fragment } from 'react';

/** A line of a job with every «name» in bold. */
export function Named({ text }: { text: string }) {
  return (
    <>
      {text.split(/(«[^»]*»)/).map((part, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the parts of one string, their order is the key
        <Fragment key={i}>{part.startsWith('«') ? <b>{part}</b> : part}</Fragment>
      ))}
    </>
  );
}

/** The steps as a numbered list. */
export function StepList({ steps }: { steps: string[] }) {
  return (
    <ol className="steps">
      {steps.map((step) => (
        <li key={step}>
          <Named text={step} />
        </li>
      ))}
    </ol>
  );
}
