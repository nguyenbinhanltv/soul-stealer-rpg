/** A phone in a gamepad: the page is laid out for the gamepad until he touches the glass. What he touches has to wait for
 * the finger to go before it moves, or his tap lands on the button beside it. */

/**
 * Puts a finger on the buttons in `within`, one after the other, and lifts it without a tap. `lean` moves a stick of the
 * gamepad that nothing on a page listens to, so that he plays with it again. No more than `most` of them are touched,
 * from the first to the last. Answers with how many that were, how many the page moved once the finger had gone, and
 * those that moved while it was still there.
 */
export async function pressed(page, within, lean, most = 12) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const buttons = page.locator(within).locator('button:visible:enabled');
  const all = await buttons.count(),
    count = Math.min(all, most),
    moved = [];
  let changed = 0;
  for (let i = 0; i < count; i++) {
    await lean(1);
    await page.locator('.ui[data-pad]').waitFor({ state: 'attached' });
    await lean(0);
    await page.waitForTimeout(60);
    const button = await buttons.nth(count > 1 ? Math.round((i * (all - 1)) / (count - 1)) : 0).elementHandle();
    await button.scrollIntoViewIfNeeded();
    const at = await button.boundingBox();
    const [x, y] = [at.x + at.width / 2, at.y + at.height / 2];
    await touch('touchStart', [{ x, y, id: 1 }]);
    await page.waitForTimeout(200);
    const [far, name, under] = await button.evaluate(
      (e, [x, y, left, top]) => {
        const now = e.getBoundingClientRect(),
          there = document.elementFromPoint(x, y);
        const said = (el) => (el?.ariaLabel || el?.textContent || '').trim().slice(0, 30);
        return [Math.hypot(now.x - left, now.y - top), said(e), e.contains(there) ? '' : said(there?.closest('button') ?? there)];
      },
      [x, y, at.x, at.y],
    );
    if (far > 2 || under) moved.push(name + ' by ' + Math.round(far) + ' px' + (under && ', with the finger on ' + under));
    await touch('touchCancel', []);
    await page.locator('.ui:not([data-pad])').waitFor({ state: 'attached' });
    const then = (await button.boundingBox()) ?? at;
    if (Math.hypot(then.x - at.x, then.y - at.y) > 2) changed++;
  }
  await cdp.detach();
  return { count, changed, moved };
}

/**
 * Puts a finger on `what`, which `go` takes off the page, and lifts it only then. Whether the page is laid out for the
 * gamepad again once he plays on with that: nobody but the control that is gone hears of the finger that went.
 */
export async function orphaned(page, what, go, lean) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const control = await page.locator(what).first().elementHandle();
  const at = await control.boundingBox();
  await touch('touchStart', [{ x: at.x + at.width / 2, y: at.y + at.height / 2, id: 1 }]);
  await go();
  await page.waitForFunction((e) => !e.isConnected, control);
  await touch('touchEnd', []);
  await cdp.detach();
  // Longer than the page waits after a finger.
  await page.waitForTimeout(600);
  await lean(1);
  const back = await page
    .locator('.ui[data-pad]')
    .waitFor({ state: 'attached', timeout: 4000 })
    .then(() => true, () => false);
  await lean(0);
  return back;
}
