/** What a thumb on one of the four skills tells the fight. */
import { createElement as h } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { InputController, type InputHandlers } from '../src/engine/input';
import { SkillButton } from '../src/ui/touch/TouchControls';
import { stage } from './world/stage';

afterEach(() => vi.unstubAllGlobals());

interface Thumb {
  onPointerDown(event: object): void;
  onLostPointerCapture(): void;
  onClick(event: object): void;
}

it('holds a skill for as long as the thumb stays on it', async () => {
  vi.stubGlobal('window', new EventTarget());
  const input = new InputController(new EventTarget() as HTMLElement, { onDevice() {} } as unknown as InputHandlers);
  input.enabled = true;
  const page = await stage(() => h(SkillButton, { input, slot: 'q', icon: 'thunder', className: 'thumb--volley', children: 'Thốn Lôi' }));
  const [button] = page.each('BUTTON');
  const thumb = () => Object.entries(button).find(([key]) => key.startsWith('__reactProps$'))![1] as Thumb;
  const land = () => thumb().onPointerDown({ button: 0, pointerId: 1, currentTarget: { setPointerCapture() {} } });
  const now = () => (input.sample(), [input.took('q'), input.holding('q')]);

  land();
  expect(now()).toEqual([true, true]);
  expect(now()).toEqual([false, true]);
  thumb().onLostPointerCapture();
  expect(now()).toEqual([false, false]);
  // Whoever cannot hold presses it once.
  thumb().onClick({ detail: 0 });
  expect(now()).toEqual([true, false]);
  // On a phone the last skill leaves the screen while it rests, and with it the button under the thumb.
  land();
  await page.leave();
  expect(now()).toEqual([true, false]);
  input.dispose();
});
