// Scenario K of bench/camp-e2e.mjs: a unit with a company below: the company man on the sketch, no sketch in the view of
// the company, and no drawing in any file of the exchange. Dev only, not in CI.
import fs from 'fs';
import path from 'path';
import {
  CODE,
  Office,
  TMP,
  api,
  campTab,
  dialog,
  dragPiece,
  flat,
  main,
  nameSelected,
  plainIn,
  press,
  pressPlace,
  seedCamp,
  startAt,
  tick,
  up,
  wait,
} from './camp-kit.mjs';
import { FILES, answerFile, sendUp, takeFile, until } from './levels-kit.mjs';

const COMPANY = '1ος Λόχος';
const K_PLACE = 'Θέση Κοτσυφιού';
const K_PLAN = 'Πεδίο Ελαφιού';

/** The first drawing of an office, through the screen: the code, one place with the gate, «Αποθήκευση». */
async function draw(o, place, plan) {
  await campTab(o);
  await press(o, 'Σχεδίασέ το…');
  await o.page.getByLabel('Κωδικός', { exact: true }).fill(CODE);
  await o.page.getByLabel('Ξανά ο κωδικός', { exact: true }).fill(CODE);
  await press(o, 'Ξεκίνα το σχέδιο', dialog(o));
  await o.page.locator('.campdraw').waitFor();
  await wait(800);
  await dragPiece(o, 'Θέση υπηρεσίας', 0.3, 0.3);
  await nameSelected(o, place);
  await tick(o, 'Σκοπιά Πύλης');
  await o.page.getByLabel('Όνομα σχεδίου').fill(plan);
  await press(o, 'Αποθήκευση', o.page.locator('.campdraw'));
  await o.page.locator('.campday').waitFor();
  await wait(800);
}

async function join(U, K) {
  await U.setLevel('Μονάδα');
  await U.page.fill('#ol-self-name', '4η Μονάδα');
  await U.page.press('#ol-self-name', 'Enter');
  await wait(500);
  const invite = path.join(FILES, 'camp-invite.gil');
  await U.levelCard();
  await U.dlg(invite);
  await U.click('Φτιάξε πρόσκληση…');
  await U.page.fill('#ol-name', COMPANY);
  await U.page.locator('[role=dialog]').getByRole('button', { name: 'Φτιάξε πρόσκληση' }).last().click();
  await wait(1000);
  await K.levelCard();
  await K.dlg(null, invite);
  await K.click('Άνοιξε πρόσκληση…');
}

/** «Βάλε άτομο» at the unit's place: a man of the company, chosen in the seat window. */
async function seatCompanyMan(U, place, note, need) {
  const pool = (await api(U, 'orgPool')).pools[0];
  await campTab(U);
  const today = main(U).getByRole('button', { name: 'Σήμερα', exact: true });
  if (await today.count()) await today.click();
  for (let i = 0; i < 4; i++) await main(U).getByRole('button', { name: 'Επόμενη μέρα' }).click();
  await press(U, 'Όλη η μέρα', main(U));
  await pressPlace(U, place);
  await U.page.locator('.campday__side').getByRole('button', { name: 'Βάλε άτομο' }).first().click();
  await wait(900);
  const man = pool.people[0];
  await dialog(U).locator('input').first().fill(man.last);
  await wait(600);
  const window = up(flat(await dialog(U).textContent()));
  need(window.includes(up(man.last)) && window.includes(up(COMPANY)), `${man.last} of the company not offered`);
  await U.shot('K1-window-company');
  await dialog(U)
    .getByRole('button', { name: /Βάλ. αυτόν/ })
    .first()
    .click();
  await wait(1500);
  const side = up(flat(await U.page.locator('.campday__side').textContent()));
  need(side.includes(up(man.last)), `${man.last} not on the sketch: ${side}`);
  const offices = await U.page.locator('.campday__office').allTextContents();
  need(offices.length > 0, 'no office after the name of the company man');
  await U.shot('K2-company-man-on-sketch');
  note(`${man.last} of «${COMPANY}» offered by the window and on the unit's sketch`);
}

/** Every file of the exchange: the package up of the company, the answer down and the desk files of the unit. */
async function exchange(U, K, note, need) {
  const names = [K_PLACE, K_PLAN];
  const pack = await sendUp(K, 'file', FILES);
  need(pack, 'no package up');
  const answer = await answerFile(U, COMPANY, FILES);
  need(answer, 'no answer down');
  const desk = path.join(TMP, 'desk');
  fs.mkdirSync(desk, { recursive: true });
  const gid = path.join(desk, 'desk.gid');
  await U.dlg(gid);
  const inv = await api(U, 'orgDeskInvite', 'Γραφείο Υπηρεσιών', ['duty']);
  need(inv?.ok && fs.existsSync(gid), `no desk package: ${inv?.error}`);
  await U.dlg(null, desk);
  const sync = await api(U, 'orgDeskSync', 'usb');
  need(sync?.ok, `no desk round: ${sync?.error}`);
  const all = fs.readdirSync(desk, { recursive: true }).map((f) => path.join(desk, String(f)));
  const files = [pack, answer, ...all.filter((f) => fs.statSync(f).isFile())];
  const words = [CODE, ...names, 'stratopedo', ...U.campNames];
  const found = plainIn(files, words);
  need(!found.length, found.join('; '));
  need(!files.some((f) => /\.gls$/.test(f)), `a drawing travels: ${files}`);
  note(`${files.map((f) => path.basename(f)).join(', ')}: no drawing, no code, no name of a place`);
}

/** Registers K. */
export async function unitScenario({ run, need, NAMES }) {
  await run('K', 'a unit: the company man on the sketch, nothing travels', async (note) => {
    const U = new Office('unit');
    const K = new Office('company');
    await seedCamp(U.data, { n: 8, tag: 'u', cadreIds: 'u' });
    await seedCamp(K.data, { n: 12, tag: 'k', cadreIds: 'k', offset: 20 });
    await startAt(U);
    await startAt(K);
    try {
      await join(U, K);
      await draw(K, K_PLACE, K_PLAN);
      await draw(U, NAMES.pile, NAMES.plan);
      U.campNames = [NAMES.pile, NAMES.plan];
      const pack = await sendUp(K, 'file', FILES);
      need(pack, 'no first package');
      await takeFile(U, pack);
      need(await until(async () => (await api(U, 'orgPool')).pools?.length === 1, 20000), 'no pool');
      await U.reload();
      await seatCompanyMan(U, NAMES.pile, note, need);
      await U.switchTo(COMPANY);
      await U.nav('Υπηρεσίες');
      await wait(900);
      const tabs = (await main(U).getByRole('tab').allTextContents()).map(flat);
      await U.shot('K3-company-view');
      need(!tabs.some((t) => t.includes('Στρατόπεδο')), `company view tabs: ${tabs}`);
      await U.home();
      note(`view of the company: tabs ${tabs.join(' | ') || 'none'}`);
      await exchange(U, K, note, need);
    } catch (e) {
      await U.shot('fail-K-unit');
      await K.shot('fail-K-company');
      throw e;
    } finally {
      await K.stop();
      await U.stop();
    }
  });
}
