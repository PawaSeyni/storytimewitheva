// Every Spanish and French edition with its own ASIN must name its local Amazon store.
// Edition.marketplace defaults to 'com', so forgetting it sends the buyer to the US store
// without any error. tests/seo/monetization.test.mjs then checks the rendered links.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCatalog } from '../../scripts/lib/catalog.mjs';

const { books } = await loadCatalog();

for (const lang of ['es', 'fr']) {
  test(`buy links: every ${lang} edition with its own ASIN is set to amazon.${lang}`, () => {
    const editions = books.filter((b) => b.editions[lang]?.asin);
    assert.ok(editions.length > 0, `no ${lang} editions with an ASIN in the catalog`);
    const wrong = editions
      .filter((b) => b.editions[lang].marketplace !== lang)
      .map((b) => `${b.id} (${b.editions[lang].marketplace ?? 'missing, so amazon.com'})`);
    assert.deepEqual(wrong, [], `add marketplace: '${lang}' to these ${lang} editions in src/data/books.data.ts`);
  });
}

test('buy links: English editions stay on amazon.com', () => {
  const wrong = books.filter((b) => (b.editions.en.marketplace ?? 'com') !== 'com').map((b) => b.id);
  assert.deepEqual(wrong, []);
});
