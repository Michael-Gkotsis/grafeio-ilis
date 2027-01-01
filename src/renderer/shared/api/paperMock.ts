// The printed papers with their own window, in the browser mode (`npm run ds:local`) and the benches.
//
// Purpose: `paperMock` = made-up previews and exports of the ατομική καρτέλα, the θάλαμοι and the weapons room.
// Does NOT: make a file; never part of the real app.
// Owner layer: renderer/shared/api. Why: a file apart from mockApi.ts, which is at its size limit.
// Covering test: test/ipc-contract.test.ts.
import type { Api, FormPv } from '../../../shared/api';

// the browser mode has no Excel: one made-up card page
const cardPage = (n: number) =>
  '<div class="pg" style="width:794px;height:1123px;padding:60px;font:14px Arial;color:#000">' +
  '<h2 style="text-align:center">ΑΤΟΜΙΚΗ ΚΑΡΤΕΛΑ</h2><p style="text-align:center">Δοκιμαστική σελίδα ' +
  n +
  ': το πραγματικό αρχείο φαίνεται μόνο στην εφαρμογή.</p>' +
  '<table style="width:100%;border-collapse:collapse">' +
  ['ΣΤΟΙΧΕΙΑ', 'ΑΔΕΙΕΣ', 'ΥΠΗΡΕΣΙΕΣ']
    .map(
      (h) =>
        '<tr><th style="text-align:left;border-bottom:1px solid #000;padding-top:18px">' +
        h +
        '</th></tr><tr><td style="border:1px solid #000;height:120px"></td></tr>',
    )
    .join('') +
  '</table></div>';
const roomMock: Pick<Api, 'roomPreview' | 'roomExport'> = {
  roomPreview: async (p) => ({
    css: '',
    warnings: [],
    marks: [],
    ms: 0,
    sheets: [{ name: 'ΘΑΛΑΜΟΙ', pages: 1, html: cardPage(1).replace('ΑΤΟΜΙΚΗ ΚΑΡΤΕΛΑ', 'ΘΑΛΑΜΟΙ: ' + p.what) }],
  }),
  roomExport: async (p, how) => ({
    ok: true,
    file: '(δοκιμή) ΘΑΛΑΜΟΙ ' + p.what + '.' + (how === 'pdf' ? 'pdf' : 'xlsx'),
    warnings: [],
  }),
};
const armoryMock: Pick<Api, 'armoryPreview' | 'armoryExport'> = {
  armoryPreview: async (p) => ({
    css: '',
    warnings: [],
    marks: [],
    ms: 0,
    sheets: p.keys.map((k) => ({
      name: k,
      pages: 1,
      html: cardPage(1).replace('ΑΤΟΜΙΚΗ ΚΑΡΤΕΛΑ', p.what === 'room' ? 'ΣΧΕΔΙΟ ΟΠΛΑΠΟΘΗΚΗΣ' : 'ΟΠΛΟΒΑΣΤΟΣ'),
    })),
  }),
  armoryExport: async (p, how) => ({
    ok: true,
    file: '(δοκιμή) ΟΠΛΑΠΟΘΗΚΗ ' + p.what + '.' + (how === 'pdf' ? 'pdf' : 'xlsx'),
    warnings: [],
  }),
};
const fakeCardPv = (): FormPv => ({
  css: '',
  warnings: [],
  marks: [],
  ms: 0,
  sheets: [{ name: 'ΚΑΡΤΕΛΑ', pages: 2, html: cardPage(1) + cardPage(2) }],
});
const cardMock: Pick<Api, 'cardPreview' | 'cardExport'> = {
  cardPreview: async () => fakeCardPv(),
  cardExport: async (_w, _p, how) => ({
    ok: true,
    file: '(δοκιμή) ΑΤΟΜΙΚΗ ΚΑΡΤΕΛΑ.' + (how === 'pdf' ? 'pdf' : 'xlsx'),
    warnings: [],
  }),
};
/** The card, the θάλαμοι and the weapons room in the browser. */
export const paperMock = { ...cardMock, ...roomMock, ...armoryMock };
