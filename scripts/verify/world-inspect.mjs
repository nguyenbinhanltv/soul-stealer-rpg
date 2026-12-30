/** Runs in the page. What is clipped, covered, too small to touch or out of reach, in the open page or, with `hud`, on
 * the screen while he plays. */
export const inspect = (hud) => {
  const bad = [],
    box = (e) => e.getBoundingClientRect(),
    name = (e) => (e.getAttribute('aria-label') || e.textContent || e.className).trim().slice(0, 40);
  const seen = (e) => {
    const b = box(e),
      s = getComputedStyle(e);
    return b.width > 1 && b.height > 1 && s.visibility !== 'hidden' && s.opacity !== '0';
  };
  if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('page scrolls sideways');
  const touched = matchMedia('(pointer: coarse)').matches;
  const small = (e) => {
    const b = box(e);
    if (!touched) return;
    if (b.width < 43.5 || b.height < 43.5)
      bad.push(name(e) + ' is only ' + Math.round(b.width) + '×' + Math.round(b.height) + ' px to touch');
  };
  // The readout stays on the screen beside a page, where its realm and its count have less room.
  const level = [...document.querySelectorAll('.world .hub-level')].filter(seen).at(-1);
  for (const e of level?.children ?? [])
    if (e.scrollWidth > e.clientWidth || box(e).bottom > box(level).bottom + 2) bad.push('the readout cuts off ' + name(e));
  if (hud) {
    const parts = ['.hud__status', '.quick', '.vitals', '.hub-keys', '.hub-tools', '.hub-team', '.boss', '.hub-alert', '.stick__base', '.touch__buttons', '.world-actions'];
    const all = parts.flatMap((q) =>
      [...document.querySelectorAll('.world ' + q)].filter(seen).map((e) => [q, box(e)]),
    );
    for (const [q, b] of all)
      if (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1)
        bad.push(q + ' leaves the screen');
    for (let i = 0; i < all.length; i++)
      for (let k = i + 1; k < all.length; k++) {
        const [a, x] = all[i],
          [b, y] = all[k];
        const w = Math.min(x.right, y.right) - Math.max(x.left, y.left),
          v = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top);
        if (w > 3 && v > 3) bad.push(a + ' covers ' + b + ' by ' + Math.round(w) + '×' + Math.round(v));
      }
    // Where the swordsman stands on the screen, measured in pictures of both views. He is as tall as the view is.
    const upright = innerHeight > innerWidth;
    const half = innerHeight * (upright ? 0.04 : 0.085),
      [head, feet] = (upright ? [0.44, 0.62] : [0.4, 0.68]).map((k) => k * innerHeight);
    const around = '.world :is(.world-actions button, .note, .vitals, .touch__buttons)';
    for (const e of document.querySelectorAll(around)) {
      const b = box(e);
      const w = Math.min(b.right, innerWidth / 2 + half) - Math.max(b.left, innerWidth / 2 - half),
        v = Math.min(b.bottom, feet) - Math.max(b.top, head);
      if (seen(e) && w > 3 && v > 3)
        bad.push(name(e) + ' covers the swordsman by ' + Math.round(w) + '×' + Math.round(v));
    }
    // The joystick answers on the whole left half, so a control must win at its edges as well as in its middle.
    const taps = '.touch__buttons button, .quick button, .hub-tools button, .hub-team button, .world-actions button, .rank__name, .world-track';
    for (const e of document.querySelectorAll(taps))
      if (seen(e)) {
        small(e);
        const b = box(e);
        const spots = [0.1, 0.3, 0.5, 0.7, 0.9].map((k) => [k, 0.5]);
        // A target that is larger than its words has to answer above and below them as well.
        if (!e.closest('.touch__buttons')) spots.push([0.5, 0.08], [0.5, 0.92]);
        const lost = spots.filter(
          ([x, y]) => !e.contains(document.elementFromPoint(b.x + b.width * x, b.y + b.height * y)),
        );
        if (lost.length)
          bad.push(name(e) + ' loses the tap at ' + lost.map((at) => at.map((k) => k * 100 + '%')).join(' '));
      }
    return bad;
  }
  const sheet = document.querySelector('.world-panel'),
    list = sheet.querySelector('.settings__list'),
    frame = box(list);
  if (list.scrollWidth > list.clientWidth + 2)
    bad.push('list scrolls sideways by ' + (list.scrollWidth - list.clientWidth));
  // A question stands under the list and is read like it.
  for (const e of sheet.querySelectorAll(':is(.settings__list, .hub-foot) :is(button, p, h3, input, span)')) {
    if (!seen(e)) continue;
    const b = box(e);
    // The tap area may reach past the column. What is written may not.
    const text = document.createRange();
    text.selectNodeContents(e);
    const t = text.getBoundingClientRect();
    if (t.width && (t.left < frame.left - 3 || t.right > frame.right + 3))
      bad.push(e.tagName + ' ' + name(e) + ' is cut off');
    if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === 'hidden')
      bad.push(name(e) + ' is clipped');
    if (e.tagName === 'BUTTON') small(e);
    if (touched && e.tagName === 'INPUT' && b.height < 43.5)
      bad.push(name(e) + ' is only ' + Math.round(b.height) + ' px high');
  }
  for (const e of list.querySelectorAll('summary')) if (seen(e)) small(e);
  // Buttons in one line are told apart by the room between their words, which has to be wider than any inside them.
  const rows = '.world-row, .world-pair, .choice';
  for (const row of list.querySelectorAll(rows)) {
  const words = [...row.querySelectorAll('button')]
    .filter((e) => seen(e) && e.closest(rows) === row)
    .map((e) => {
      const text = document.createRange();
      text.selectNodeContents(e);
      return [e, text.getBoundingClientRect()];
    });
  for (let i = 1; i < words.length; i++) {
    const [[a, x], [b, y]] = [words[i - 1], words[i]];
    const gap = Math.round(y.left - x.right);
    if (Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 4 && gap < 18)
      bad.push(name(a) + ' and ' + name(b) + ' are only ' + gap + ' px apart');
  }
  }
  for (const e of sheet.querySelectorAll('.button--primary')) {
    if (!seen(e)) continue;
    const style = getComputedStyle(e);
    const ink = 'rgb(' + style.getPropertyValue('--ink').trim().split(/[ ,]+/).join(', ') + ')';
    if (style.color !== ink) bad.push(name(e) + ' is written in ' + style.color + ' instead of ink');
  }
  const close = sheet.querySelector('.settings__foot button'),
    c = box(close);
  small(close);
  if (c.left < 0 || c.top < 0 || c.right > innerWidth || c.bottom > innerHeight)
    bad.push('the close button leaves the screen');
  if (!close.contains(document.elementFromPoint(c.x + c.width / 2, c.y + c.height / 2)))
    bad.push('the close button is covered');
  const resume = sheet.querySelector('.hub-return');
  if (resume) {
    small(resume);
    const b = box(resume);
    if (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1)
      bad.push('the return button leaves the screen');
    if (!resume.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)))
      bad.push('the return button is covered');
    const vital = sheet.querySelector('.hub-safety .hub-health');
    if (!vital || !seen(vital)) bad.push('the open page lost the live health bar');
    else {
      const hp = box(vital);
      if (hp.left < 0 || hp.top < 0 || hp.right > innerWidth || hp.bottom > innerHeight)
        bad.push('the health bar leaves the screen');
      const panel = box(sheet.querySelector('.settings__sheet'));
      if (Math.min(hp.right, panel.right) > Math.max(hp.left, panel.left) && hp.bottom > frame.top && hp.top < frame.bottom)
        bad.push('the health bar crosses the reading area');
    }
  }
  if (frame.height < 120) bad.push('only ' + Math.round(frame.height) + ' px left to read');
  return bad;
};
