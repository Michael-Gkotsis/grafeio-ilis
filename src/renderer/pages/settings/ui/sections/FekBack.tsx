// «Άλλαξε από το ΦΕΚ: …» with the button that goes back to it.
// Purpose: `FekBack` for the cards with a number of the law (BorderCard, AwayLimitsBox).
// Does NOT: know the numbers or build the command.
// Owner layer: renderer/pages/settings. Covering test: test/fek-screen.test.ts.
import { Button } from '../../../../shared/ui';

/** Nothing while `text` is null. */
export function FekBack({ text, onBack }: { text: string | null; onBack: () => void }) {
  if (!text) return null;
  return (
    <span className="field__help">
      {text}{' '}
      <Button size="sm" variant="link" onClick={onBack}>
        Όπως το ΦΕΚ
      </Button>
    </span>
  );
}
