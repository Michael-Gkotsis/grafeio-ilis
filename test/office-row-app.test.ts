// @vitest-environment jsdom
// The office buttons in the running app (step 3a): a press and a pick in the top bar keep the screen and the tab, the
// total kept from before opens at once, and the numbers stay while one office is shown.
import { afterEach, describe, expect, it } from 'vitest';
import { type Opened, openApp } from './support/higher-office';

let app: Opened | null = null;
afterEach(() => {
  app?.close();
  app = null;
});

const chips = () => [...document.querySelectorAll<HTMLButtonElement>('.officerow__line:first-child button')];
const pressed = () => chips().find((c) => c.getAttribute('aria-pressed') === 'true')?.textContent ?? '';
const tab = () => document.querySelector('.main [role=tab][aria-selected="true"]')?.textContent ?? '';
const numbers = () => chips().map((c) => c.querySelector('.cnt')?.textContent ?? '');
const press = (i: number) => app!.press(chips()[i].querySelector('.cnt')!.previousSibling!.textContent!, '.officerow');
const reads = () => app!.calls.filter((c) => c.name === 'orgMerged').length;

describe('the office buttons of Στρατιώτες', () => {
  it('keep the tab on a press, keep their numbers and go back to the kept total at once', async () => {
    app = await openApp();
    await app.until(() => !!document.querySelector('.ut'), 'the total');
    await app.press('Στρατιώτες', '.sidenav');
    await app.until(() => chips().length > 1, 'the buttons');
    await app.press('Ημερολόγιο κωλυομένων', '.main');
    const before = numbers();
    const [all, ...offices] = before.map(Number);
    expect(offices.reduce((a, n) => a + n, 0)).toBe(all);
    const asked = reads();
    await press(2);
    await app.until(() => pressed() === chips()[2].textContent && tab() === 'Ημερολόγιο κωλυομένων', 'one office');
    expect(numbers()).toEqual(before);
    await press(0);
    await app.until(() => pressed().startsWith('Όλη η Μονάδα') && tab() === 'Ημερολόγιο κωλυομένων', 'the total');
    expect(reads()).toBe(asked);
    // the top bar switch keeps the screen too
    const name = chips()[2].querySelector('.cnt')!.previousSibling!.textContent!;
    await app.press('', '.topbar__scope');
    await app.press(name, '.more__menu');
    await app.until(() => pressed() === chips()[2].textContent && tab() === 'Ημερολόγιο κωλυομένων', 'the pick');
    expect(app.text('.main h1, .main')).not.toContain('Κάτι πήγε στραβά');
  });
});
