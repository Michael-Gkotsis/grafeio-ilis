// @vitest-environment jsdom
// «Γράφημα» on the page: the switch, the columns, the types, a press that opens the list, and the Excel.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../src/renderer/pages/tableview/ui/chart/svgPng', () => ({
  svgPng: vi.fn(async () => 'PNG'),
}));
import { svgPng } from '../src/renderer/pages/tableview/ui/chart/svgPng';
import { NO_PICTURE } from '../src/renderer/pages/tableview/ui/chart/withPicture';
import { $, $$, byText, key, open, press, setUp, show, tearDown, text, tick } from './support/tableview-screen';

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
  await open('view');
};
const rooms = () => show({ tvw: 'month-duty-rooms' });
const excel = () => press(byText('.tv__dock button', 'Αποθήκευση σε Excel'));

describe('the switch', () => {
  it('shows the chart in place of the table and hides «Γραμμές ⇄ Στήλες»', async () => {
    await rooms();
    expect($('.tv__turn')).toBeTruthy();
    await chartOn();
    expect($('.tv__t')).toBeNull();
    expect($('.tv__turn')).toBeNull();
    expect(shows()).toEqual(['Στρατιώτες']);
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

/** The names of the ticked boxes of «Τι δείχνει». */
const shows = () =>
  $$('.tv__shows')
    .filter((l) => l.querySelector<HTMLInputElement>('input')!.checked)
    .map((l) => l.querySelector('span')!.textContent);
const showBox = (name: string) =>
  $$('.tv__shows')
    .find((l) => l.querySelector('span')!.textContent === name)
    ?.querySelector('input');
/** Takes the other ticked columns out after ticking `name`: the chart then shows `name` alone. */
const only = async (name: string) => {
  const first = shows()[0]!;
  if (first === name) return;
  await press(showBox(name));
  await press(showBox(first));
};
const type_ = (label: string) => $$('.tv__pick').find((b) => b.textContent === label)!;

describe('the name of the picture', () => {
  it('is the column and its day, with what it means as the tip; two columns have the legend', async () => {
    await show({ tvw: 'today-rooms' });
    await chartOn();
    await only('Δύναμη');
    const name = $('.tv__chart-name')!;
    expect(name.textContent).toBe('Δύναμη · 22/12');
    expect(name.getAttribute('data-tip')).toContain('στρατιώτες');
    await press(showBox('Παρόντες'));
    expect($('.tv__chart-name')).toBeNull();
  });
});

describe('the columns', () => {
  it('are boxes that can be added and taken out; one stays', async () => {
    await rooms();
    await chartOn();
    expect(shows()).toEqual(['Στρατιώτες']);
    expect(showBox('Στρατιώτες')).toHaveProperty('disabled', true);
    await only('Υπηρεσίες');
    expect(shows()).toEqual(['Υπηρεσίες']);
  });
  it('one that goes away gives the first that fits', async () => {
    await rooms();
    await chartOn();
    await only('Υπηρεσίες');
    await open('cols');
    await press(tick('Υπηρεσίες'));
    await open('view');
    expect(shows()).toEqual(['Στρατιώτες']);
  });
  it('two of them have a legend', async () => {
    await show({ tvw: 'today-rooms' });
    await chartOn();
    await press(
      $$('.tv__shows input').find((b) => !(b as HTMLInputElement).checked && !(b as HTMLInputElement).disabled),
    );
    expect(shows()).toHaveLength(2);
    expect($$('.tv__chart .chart__legend li')).toHaveLength(2);
  });
});

describe('the types', () => {
  it('a grey one says why and does nothing', async () => {
    await show({ tvw: 'today-rooms' });
    await chartOn();
    const line = type_('Γραμμή');
    expect(line.getAttribute('aria-disabled')).toBe('true');
    expect(line.getAttribute('data-tip')).toContain('μέρες');
    await press(line);
    expect(type_('Στήλες').getAttribute('aria-pressed')).toBe('true');
    await press(type_('Μπάρες'));
    expect(type_('Μπάρες').getAttribute('aria-pressed')).toBe('true');
  });
  it('the pie fits after the rows are chosen', async () => {
    await show({ tvw: 'today-rooms' });
    await chartOn();
    await only('Δύναμη');
    expect(type_('Πίτα').getAttribute('aria-disabled')).toBe('true');
    await press($('.tv__rows-btn'));
    await press(byText('.tv__pop-all button', 'Καμία'));
    expect(text('.tv__chart')).toContain('Δεν διάλεξες καμία γραμμή.');
    const boxes = $$('.tv__pop-tick input');
    await press(boxes[0]);
    await press($$('.tv__pop-tick input')[1]);
    expect($('.tv__rows-btn')?.textContent).toContain('2 από');
    await press(type_('Πίτα'));
    expect($$('.tv__chart .chart__slice')).toHaveLength(2);
    await key('Escape', $('.tv__pop-all button')!);
    expect($('.tv__pop')).toBeNull();
  });
});

describe('a press', () => {
  it('on a bar opens «Ποιοι είναι»', async () => {
    await show({ tvw: 'today-rooms' });
    await chartOn();
    await only('Δύναμη');
    await press($('.tv__chart .chart__mark[role="button"]'));
    expect(text('.tv__panel h2')).toContain('Δύναμη');
  });
  it('on a part of «Σε κομμάτια» opens the list of that part', async () => {
    await show({ tvw: 'today-rooms' });
    await chartOn();
    await only('Δύναμη');
    await press(type_('Σε κομμάτια'));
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
    expect(svg).toContain('ΣΤΡΑΤΙΩΤΕΣ');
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
