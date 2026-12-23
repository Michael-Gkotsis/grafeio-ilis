// @vitest-environment jsdom
// «Γράφημα» on the page: the switch, the column, the second switch, a press that opens the list, and the Excel.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../src/renderer/pages/tableview/ui/chart/svgPng', () => ({
  svgPng: vi.fn(async () => 'PNG'),
}));
import { svgPng } from '../src/renderer/pages/tableview/ui/chart/svgPng';
import { NO_PICTURE } from '../src/renderer/pages/tableview/ui/chart/withPicture';
import { $, $$, byText, open, pick, press, setUp, show, tearDown, text, tick } from './support/tableview-screen';

beforeAll(() => {
  setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(tearDown);

const wait = async (sel: string) => {
  await vi.waitFor(() => {
    if (!$(sel)) throw new Error('waiting for ' + sel);
  });
};
const chartOn = async () => {
  await press(byText('.tv__look button', 'Γράφημα'));
  await wait('.tv__chart .chart__svg');
};
const rooms = () => show({ tvw: 'month-duty-rooms' });
const excel = () => press(byText('.tv__dock button', 'Αποθήκευση σε Excel'));

describe('the switch', () => {
  it('shows the chart in place of the table and hides «Γραμμές ⇄ Στήλες»', async () => {
    await rooms();
    expect(byText('.tv__tools button', 'Γραμμές ⇄ Στήλες')).toBeTruthy();
    await chartOn();
    expect($('.tv__t')).toBeNull();
    expect(byText('.tv__tools button', 'Γραμμές ⇄ Στήλες')).toBeUndefined();
    expect(text('.tv__chart')).toContain('Υπηρεσίες ανά άτομο');
    expect($('.tv__chart .chart__svg')?.getAttribute('aria-label')).toContain('Υπηρεσίες του μήνα ανά θάλαμο');
    await press(byText('.tv__look button', 'Πίνακας'));
    expect($('.tv__t')).toBeTruthy();
  });
  it('another view opens on the table, and the chart does not mark the view as changed', async () => {
    await show();
    await chartOn();
    expect(text()).not.toContain('αλλαγμένη');
    await press($('.tv__view'));
    await press($$('button').find((b) => b.textContent?.startsWith('Σήμερα ανά θάλαμο')));
    expect($('.tv__chart')).toBeNull();
    expect($('.tv__t')).toBeTruthy();
  });
});

describe('the column', () => {
  it('can be chosen; a column that goes away gives the first that fits', async () => {
    await rooms();
    await chartOn();
    await pick('Δείχνει', 'Υπηρεσίες');
    expect($('[aria-label="Δείχνει"]')?.textContent).toContain('Υπηρεσίες');
    await open('cols');
    await press(tick('Υπηρεσίες'));
    expect($('[aria-label="Δείχνει"]')?.textContent).toContain('Υπηρεσίες ανά άτομο');
  });
});

describe('a press', () => {
  it('on a bar opens «Ποιοι είναι»', async () => {
    await show({ tvw: 'today-rooms' });
    await chartOn();
    await pick('Δείχνει', 'Δύναμη');
    await press($('.tv__chart .chart__mark[role="button"]'));
    expect(text('.tv__panel h2')).toContain('Δύναμη');
  });
  it('on a part of «Σε κομμάτια» opens the list of that part', async () => {
    await show({ tvw: 'today-rooms' });
    await chartOn();
    await pick('Δείχνει', 'Δύναμη');
    await press(byText('.tv__chart button', 'Σε κομμάτια'));
    expect(text('.tv__chart')).toContain('Παρόντες + Κωλυόμενοι + Απόντες');
    await press($('.tv__chart .chart__mark[role="button"]'));
    expect(text('.tv__panel h2')).toContain('Παρόντες');
  });
});

describe('the files', () => {
  it('the Excel gets the picture only with the chart on', async () => {
    const { sheets } = await rooms();
    await excel();
    expect(sheets[0].list[0]).not.toHaveProperty('png');
    await chartOn();
    await excel();
    await vi.waitFor(() => expect(sheets).toHaveLength(2));
    expect(sheets[1].list[0].png).toBe('PNG');
    const svg = vi.mocked(svgPng).mock.calls[0][0];
    expect(svg).toContain('ΥΠΗΡΕΣΙΕΣ ΑΝΑ ΑΤΟΜΟ');
    expect(svg).not.toContain('var(');
    expect(svg).toContain('#677423');
    expect(sheets[1].list[0].rows).toEqual(sheets[0].list[0].rows);
  });
  it('a picture that cannot be made leaves the file and says so', async () => {
    vi.mocked(svgPng).mockResolvedValueOnce(null);
    const { sheets } = await rooms();
    await chartOn();
    await excel();
    await vi.waitFor(() => expect(sheets).toHaveLength(1));
    expect(sheets[0].list[0]).not.toHaveProperty('png');
    await vi.waitFor(() => expect(text()).toContain(NO_PICTURE));
  });
  it('the form dialog says it takes the table', async () => {
    await rooms();
    await chartOn();
    await press(byText('.tv__dock button', "Βάλ' το σε έντυπο"));
    await vi.waitFor(() => expect(text()).toContain('Στο έντυπο μπαίνει ο πίνακας, όχι το γράφημα.'));
  });
});
