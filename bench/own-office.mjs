// An office with offices below starts on the total of all of them. The walks and the timings are about the OWN office,
// so they pick it in the switch of the top bar first. Nothing happens when there is no switch (an office with none below).
export async function ownOffice(page) {
  const sw = page.locator('.topbar__scope .more__btn');
  if (
    !(await sw.waitFor({ timeout: 2000 }).then(
      () => true,
      () => false,
    ))
  )
    return;
  await page.waitForTimeout(700); // the total loads after the switch is there
  await sw.click();
  await page.locator('.more__menu [role=menuitem]').nth(1).click(); // 0 = all offices, 1 = the own one
  await page.waitForTimeout(400);
}
