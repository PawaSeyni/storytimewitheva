// The Story Dice page must fit a phone in every language. The "roll all dice" label could
// not wrap, so the Spanish page scrolled 96 px sideways at 390 px wide and the French 45 px.
import { test, expect } from './_app';

for (const prefix of ['', '/es', '/fr']) {
  for (const width of [320, 390]) {
    test(`story dice fits a ${width}px screen, before and after a roll: ${prefix || '/en'}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`${prefix}/activities/story-builder/`);
      const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      const rollAll = page.getByRole('button', { name: /ROLL ALL|LANZAR TODOS|LANCER TOUS/ });
      await expect(rollAll).toBeVisible();
      expect(await overflow()).toBeLessThanOrEqual(0);
      // The label wraps inside the button rather than spilling out of it.
      expect(await rollAll.evaluate((b) => b.scrollWidth <= b.clientWidth && b.scrollHeight <= b.clientHeight)).toBe(true);
      await rollAll.click();
      await expect(rollAll).toBeEnabled();
      expect(await overflow()).toBeLessThanOrEqual(0);
    });
  }
}
