// The locked drawing of the camp in the browser mode (`npm run ds:local`) and the benches.
//
// Purpose: `campMock` = the same states as main, with the drawing and the code in memory of the page.
// Does NOT: encrypt, write or wait after wrong codes; never part of the real app.
// Owner layer: renderer/shared/api. Why: a file apart from mockApi.ts, which is at its size limit.
// Covering test: test/camp-file.test.ts.
import { readCamp } from '../../../core/camp/readCamp';
import type { CampPlan } from '../../../core/camp/types';
import type { Api } from '../../../shared/api';
import { campSample } from './campSample';

type CampMethods =
  | 'campState'
  | 'campCreate'
  | 'campOpen'
  | 'campLock'
  | 'campSave'
  | 'campChangeCode'
  | 'campForget'
  | 'campPreview'
  | 'campPrint';

// the browser mode has no Excel: the drawing of each chosen sketch on a made-up page
const page = (png: string | undefined) =>
  '<div class="pg" style="width:1123px;height:794px;padding:40px;font:14px Arial;color:#000">' +
  '<h2 style="text-align:center">ΣΧΕΔΙΟ ΣΤΡΑΤΟΠΕΔΟΥ</h2><p style="text-align:center">Δοκιμαστική σελίδα: το ' +
  'πραγματικό χαρτί φαίνεται μόνο στην εφαρμογή.</p>' +
  (png ? '<img style="width:100%" src="data:image/png;base64,' + png + '">' : '') +
  '</div>';

const WRONG = { ok: false as const, error: 'Λάθος κωδικός.' };
// `?camp` in the address starts with the sample drawing, locked
const wantsSample = () => typeof location !== 'undefined' && /[?&]camp(?:&|$)/.test(location.search);
let file: { code: string; plans: CampPlan[] } | null = wantsSample() ? { code: '123456', plans: campSample() } : null;
let isOpen = false;

const shortCode = (code: string) => code.normalize('NFC').length < 6 || code.length > 100;
const BAD_CODE = { ok: false as const, error: 'Ο κωδικός θέλει από 6 ως 100 χαρακτήρες.' };

/** The camp methods of `window.api` with no main process. */
export const campMock: Pick<Api, CampMethods> = {
  campState: async () => {
    if (isOpen && file) return { ok: true, state: 'open', plans: file.plans };
    return { ok: true, state: file ? 'locked' : 'none' };
  },
  campCreate: async (code) => {
    if (file) return { ok: false, error: 'Υπάρχει ήδη σχέδιο.' };
    if (shortCode(code)) return BAD_CODE;
    file = { code: code.normalize('NFC'), plans: [] };
    isOpen = true;
    return { ok: true, plans: file.plans };
  },
  campOpen: async (code) => {
    if (!file || file.code !== code.normalize('NFC')) return WRONG;
    isOpen = true;
    return { ok: true, plans: file.plans };
  },
  campLock: async () => {
    isOpen = false;
    return { ok: true };
  },
  campSave: async (plans) => {
    if (!file || !isOpen) return { ok: false, error: 'Το σχέδιο είναι κλειδωμένο.' };
    file.plans = readCamp({ plans }).plans;
    return { ok: true, plans: file.plans };
  },
  campChangeCode: async (old, next) => {
    if (shortCode(next)) return BAD_CODE;
    if (!file || file.code !== old.normalize('NFC')) return WRONG;
    file.code = next.normalize('NFC');
    return { ok: true };
  },
  campPreview: async (p) =>
    isOpen
      ? {
          css: '',
          warnings: [],
          marks: [],
          ms: 0,
          sheets: p.plans.map((id) => ({ name: id, pages: 1, html: page(p.pics.find((x) => x.plan === id)?.png) })),
        }
      : { ok: false, error: 'Το σχέδιο είναι κλειδωμένο.' },
  campPrint: async () => ({ ok: true, file: '(δοκιμή) ΣΧΕΔΙΟ ΣΤΡΑΤΟΠΕΔΟΥ.xlsx', warnings: [] }),
  campForget: async () => {
    if (!file) return { ok: false, error: 'Δεν υπάρχει σχέδιο.' };
    file = null;
    isOpen = false;
    return { ok: true };
  },
};
