// The person in the title of «Εξαγωγή καρτέλας».
//
// Purpose: `cardName` = «ΣΤΡ (ΤΘ) ΔΕΙΓΜΑΤΑΣ Ν.».
// Does NOT: follow the «ranks before names» switch: the window always says the rank.
// Owner layer: renderer/features/card-export. Why: mockup of the window (Michael, 23/12).
// Covering test: test/card-export-model.test.ts.
import { rankTxt } from '../../../../core/people/ranks';

export function cardName(p: { rank?: string; spec?: string; last: string; first: string }): string {
  const spec = p.spec ? '(' + p.spec + ')' : '';
  const initial = p.first ? p.first[0] + '.' : '';
  return [rankTxt(p as Parameters<typeof rankTxt>[0]), spec, p.last, initial].filter(Boolean).join(' ');
}
