import { test, expect } from './_app';

// Kit-page check (audit passes 29 and 30): the signup button has to be on the first screen,
// and the product shot has to stay inside the coloured band and clear of the form.
const SCREENS = [
  { name: 'phone', width: 412, height: 839 },
  { name: 'laptop', width: 1366, height: 640 },
];
const PAGES = [
  '/free/mayas-shadow-companion/',
  '/es/free/unit-courage-pack/',
  '/fr/free/sparrow-saved-forest-companion/',
  '/fr/free/bilingual-flashcards/', // tall artwork
];

for (const { name, width, height } of SCREENS) {
  for (const path of PAGES) {
    test(`landing form is on the first screen (${name}) ${path}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      const box = async (selector: string) => (await page.locator(`#email-signup ${selector}`).first().boundingBox())!;
      const button = await box('button[type="submit"]');
      expect(button.y + button.height).toBeLessThanOrEqual(height);

      const band = (await page.locator('#email-signup').boundingBox())!;
      const shot = await box('img');
      const email = await box('input[name="email"]');
      expect(shot.y + shot.height).toBeLessThanOrEqual(band.y + band.height);
      const overlaps = shot.x + shot.width > email.x && shot.x < email.x + email.width
        && shot.y + shot.height > email.y && shot.y < email.y + email.height;
      expect(overlaps).toBe(false);
    });
  }
}
