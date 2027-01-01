// Scenario J of bench/rooms-levels-e2e.mjs: an office with three desks. The desk that has the soldiers changes a κάτοψη and
// the main desk gets it; another desk is refused. The desks exchange through a shared folder. Dev only.
import path from 'path';
import { FILES, SHARED, scenario, wait } from './levels-kit.mjs';
import { api, dialog, disk, flat, main, office, openRoom, press, rooms, up } from './rooms-levels-kit.mjs';

const PEOPLE = 'Προσωπικό',
  DUTY = 'Υπηρεσίες';

/** The main desk writes the invitation of one desk. */
async function inviteDesk(um, name) {
  const file = path.join(FILES, `Γραφείο ${name}.gid`);
  await um.levelCard();
  await um.dlg(file);
  await um.click('Πρόσκληση γραφείου…');
  await um.page.fill('#dk-name', name);
  await dialog(um).locator('label.dk__area', { hasText: name }).locator('input').check();
  await dialog(um).getByRole('button', { name: 'Αποθήκευση πρόσκλησης…' }).click();
  await wait(1500);
  return file;
}
/** A fresh PC opens the invitation: the app closes (no relaunch in a test) and is started again. */
async function becomeDesk(o, file) {
  await o.levelCard();
  await o.dlg(null, file);
  await o.click('Άνοιξε πρόσκληση γραφείου (.gid)…');
  await o.click('Γίνε αυτό το γραφείο', dialog(o));
  await wait(4000);
  await o.stop();
  await up(o);
}
async function setFolder(o) {
  await o.nav('Ανταλλαγή');
  await o.dlg(null, SHARED);
  await o.click('Άλλαξε φάκελο…');
}
async function round(...list) {
  for (const o of list) await api(o, 'orgDeskSync', 'folder');
  for (const o of list) await o.reload();
}
const cadreName = async (o) => (await disk(o)).plans.find((p) => p.kind === 'c')?.name;
/** «Θάλαμοι» › the θάλαμος of στελέχη › «Σχεδίαση»: a new name, saved. */
async function renameOnScreen(o, to) {
  await rooms(o);
  await openRoom(o, 'Στελέχη');
  await press(o, 'Σχεδίαση', main(o));
  await main(o).getByLabel('Όνομα θαλάμου').fill(to);
  await press(o, 'Αποθήκευση', main(o));
  await wait(800);
}

async function deskJ(note) {
  const um = await office('deskMain', { n: 30, prefix: 'Δ' });
  await api(um, 'orgSet', { name: 'Ίλη Δοκιμής' });
  await um.reload();
  const files = [await inviteDesk(um, PEOPLE), await inviteDesk(um, DUTY)];
  const pd = await office('deskPeople'),
    ud = await office('deskDuty');
  await becomeDesk(pd, files[0]);
  await becomeDesk(ud, files[1]);
  for (const o of [um, pd, ud]) await setFolder(o);
  await round(pd, ud, um, pd, ud);
  const was = await cadreName(um);
  note((await cadreName(pd)) === was && !!was, `the desks start with the same κάτοψη «${was}»`);

  await renameOnScreen(pd, 'Στελέχη Β');
  await pd.shot('J-people-saved');
  note((await cadreName(pd)) === 'Στελέχη Β', `desk ${PEOPLE} changes the κάτοψη`);
  await round(pd, um, ud);
  note((await cadreName(um)) === 'Στελέχη Β', 'the main desk gets it');
  note((await cadreName(ud)) === 'Στελέχη Β', 'and passes it on to the other desk');

  await ud.clearToasts();
  await renameOnScreen(ud, 'Στελέχη Γ');
  const words = flat((await ud.toasts()).join(' | '));
  await ud.shot('J-duty-refused');
  note(words.includes(`Αυτό το αλλάζει το γραφείο «${PEOPLE}»`), `desk ${DUTY} is refused: «${words}»`);
  note((await cadreName(ud)) === 'Στελέχη Β', 'and its κάτοψη did not change');
}

export async function deskScenarios(want) {
  if (want('J'))
    await scenario('J', 'desks: the desk of the soldiers changes a κάτοψη; another desk is refused', deskJ);
}
