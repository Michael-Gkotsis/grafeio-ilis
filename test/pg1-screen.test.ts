// @vitest-environment jsdom
// biome-ignore-all format: dense test code, same style as the other cell-map tests
// PG.1 (Michael 17/12, mockup C6) on the screen «Αντιστοίχιση…» of the lists of another unit: the ticks of the states of a
// block, their order, the tag, the sample of today, and the heading proposal «Σωστό». Fake names only.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import type { ListModel, SvcBlockView } from '../src/core/excel-in/listMap';
import { PostsStep } from '../src/renderer/features/list-map/ui/PostsStep';
import { StatesBox } from '../src/renderer/features/list-map/ui/StatesBox';
import { missingStates, noEdits, nowOf, finalPosts } from '../src/renderer/features/list-map/model/listNow';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import type { Status } from '../src/core/model/status';

const g = globalThis as unknown as Record<string, unknown>;
g.IS_REACT_ACT_ENVIRONMENT = true;
const D = '2026-11-16';
let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as Record<string, unknown>).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  g.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const st = (pid: number, type: Status['type'], from = D, to = D): Status => ({ id: 's' + pid + type, pid, type, from, to } as Status);
const s = { ...fakeState(40), statuses: [st(5, 'NOS', '2026-11-10', '2026-11-20'), st(9, 'EY', '2026-11-14', '2026-11-18'), st(3, 'EY', '2026-11-15', '2026-11-16'), st(3, 'EA', '2026-11-15', '2026-11-30')] };
const mount = async (el: React.ReactElement) => {
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: { state: s, today: D } as never }, el))); });
};
const row = (label: string) => [...document.querySelectorAll('.tmstates__row')].find((x) => (x.querySelector('.tmstates__name')!.textContent || '').startsWith(label)) as HTMLElement;
const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find((x) => re.test(x.getAttribute('aria-label') || '')) as HTMLButtonElement;

describe('the ticks of a block', () => {
  it('ONE state: no number, no order, the value stays the plain state; ticking a second one gives `multi:…`', async () => {
    const got: string[] = [];
    await mount(React.createElement(StatesBox, { value: 'st:NOS', lines: 3, onValue: (v: string) => got.push(v) }));
    expect(document.querySelector('.tmstates__order')).toBeNull(); expect(document.body.textContent).not.toContain('Σειρά στη λίστα');
    expect(document.querySelector('.tmstates__head')!.textContent).toContain('Σήμερα: 1 άτομο, 3 γραμμές');
    await act(async () => { (row('Ε.Υ').querySelector('input') as HTMLInputElement).click(); });
    expect(got).toEqual(['multi:st:NOS+st:EY']);
  });
  it('two states: numbers, ▲ ▼, the order, the tag and the note of a man who is in two of them', async () => {
    const got: string[] = [];
    await mount(React.createElement(StatesBox, { value: 'multi:st:EY+st:EA', lines: 5, onValue: (v: string) => got.push(v) }));
    expect([...document.querySelectorAll('.tmstates__num')].map((x) => x.textContent)).toEqual(['1', '2']);
    expect(document.querySelector('.tmstates__head')!.textContent).toContain('2 άτομα');          // 9 and 3 (3 is in EA too: once)
    expect(document.querySelector('.tmstates__note')!.textContent).toMatch(/έχει και Ε\.Α: μπαίνει μία φορά, στο Ε\.Υ\./);
    await act(async () => { btn(/^Πάνω: Ε\.Α/).click(); });
    await act(async () => { (document.querySelector('input[type=radio]:not(:checked)') as HTMLInputElement).click(); });
    const tag = [...document.querySelectorAll('label')].find((l) => (l.textContent || '').startsWith('Και την κατάσταση')) as HTMLElement;
    await act(async () => { (tag.querySelector('input') as HTMLInputElement).click(); });
    expect(got).toEqual(['multi:st:EA+st:EY', 'multi:st:EY+st:EA~mix', 'multi:st:EY+st:EA~tag']);
    expect(tag.textContent).toContain('«(Ε.Υ)», «(Ε.Α)»');
  });
  it('taking the second state off gives the plain state back', async () => {
    const got: string[] = [];
    await mount(React.createElement(StatesBox, { value: 'multi:st:NOS+st:EY~mix~tag', lines: 3, onValue: (v: string) => got.push(v) }));
    await act(async () => { (row('Ε.Υ').querySelector('input') as HTMLInputElement).click(); });
    expect(got).toEqual(['st:NOS']);
  });
});

describe('the step «Θέσεις»', () => {
  const block = (over: Partial<SvcBlockView> = {}): SvcBlockView => ({ labelKey: 'ΝΟΣΟΚΟΜΕΙΟ-ΕΥ#1', label: 'ΝΟΣΟΚΟΜΕΙΟ-ΕΥ', rows: 5, groups: 5, value: 'multi:st:NOS+st:EY', sure: 'suggest', why: 'Η λέξη έχει δύο καταστάσεις', suggestLabel: 'Νοσοκομείο + Ε.Υ', show: '', ...over });
  const model = (b: SvcBlockView): ListModel => ({ ok: true, form: 'froura', kind: 'services', file: 'f.xlsx', sheets: ['Φ'], sheet: 'Φ', found: true, profileId: null, rooms: [], subs: [], svc: { header: 2, title: true, sig: false, cols: [], blocks: [b], options: [], targets: [], adds: [] } });
  it('the proposal of the heading says «Σωστό: Νοσοκομείο + Ε.Υ»; the answer is the stored `multi:` value and shows the ticks', async () => {
    const b = block(); const m = model(b); const posts: string[] = [];
    await mount(React.createElement(PostsStep, { model: m, e: noEdits(), setPost: (_b: SvcBlockView, v: string) => posts.push(v), setCreate() {}, setShow() {}, addSvc() {}, dropAdd() {}, skipSvc() {} }));
    const ok = [...document.querySelectorAll('button')].find((x) => /^Σωστό:/.test(x.textContent || ''))!;
    expect(ok.textContent).toBe('Σωστό: Νοσοκομείο + Ε.Υ');
    await act(async () => { (ok as HTMLButtonElement).click(); });
    expect(posts).toEqual(['multi:st:NOS+st:EY']);
  });
  it('a block the user made of two states: the select shows them, the ticks follow, the states count as taken, and the save keeps the string', async () => {
    const b = block({ sure: 'mine' }); const m = model(b); const e = { ...noEdits(), posts: { [b.labelKey]: 'multi:st:NOS+st:EY~tag' } };
    await mount(React.createElement(PostsStep, { model: m, e, setPost() {}, setCreate() {}, setShow() {}, addSvc() {}, dropAdd() {}, skipSvc() {} }));
    expect(document.querySelector('button[aria-label^="Τι είναι η θέση"]')!.textContent).toContain('Καταστάσεις: Νοσοκομείο + Ε.Υ');   // the select shows the chosen option, not the first one
    expect(document.querySelectorAll('.tmstates__num')).toHaveLength(2);
    expect(nowOf(b, e).value).toBe('multi:st:NOS+st:EY~tag');
    const left = missingStates(m, e).map((x) => x.value); expect(left).not.toContain('st:NOS'); expect(left).not.toContain('st:EY'); expect(left).toContain('st:EA');
    expect(finalPosts(null, e)).toEqual({ [b.labelKey]: 'multi:st:NOS+st:EY~tag' });
  });
  it('a block that is a service has no ticks', async () => {
    const b = block({ value: 'blk:1', sure: 'sure' });
    await mount(React.createElement(PostsStep, { model: model(b), e: noEdits(), setPost() {}, setCreate() {}, setShow() {}, addSvc() {}, dropAdd() {}, skipSvc() {} }));
    expect(document.querySelector('.tmstates')).toBeNull();
  });
});
