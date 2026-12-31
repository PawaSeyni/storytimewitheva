// Every parent guide offers its own printable near the top of the body (2026-12-28). The form
// used to sit at the foot of the page, where 1 of 45 readers of the most-read guide saw it,
// and it offered the generic bundle. Run after `npm run build`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadResources } from '../../scripts/lib/catalog.mjs';

const DIST = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'dist');
const { resources } = await loadResources();
const guides = resources.filter((r) => r.kind === 'article');

test('guide signup — one form per guide, after the first section, offering the guide\'s own printable, per locale', () => {
  for (const prefix of ['', 'es', 'fr']) {
    for (const g of guides) {
      const route = path.join(prefix, 'resources', g.slug);
      const h = readFileSync(path.join(DIST, route, 'index.html'), 'utf8');
      assert.equal((h.match(/id="email-signup"/g) ?? []).length, 1, `${route}: exactly one signup`);
      const at = h.indexOf('id="email-signup"');
      const article = h.indexOf(`<article id="${g.slug}"`);
      assert.ok(article > 0 && at > article, `${route}: signup inside the article`);
      assert.equal((h.slice(article, at).match(/<section>/g) ?? []).length, 1, `${route}: signup after one section`);
      assert.ok(at < h.indexOf('data-guide-next-step="compact"'), `${route}: signup before the next step`);
      const printable = resources.find((r) => r.id === g.relatedResourceIds[0]);
      const tag = h.slice(at).match(/<input[^>]*name="lead_magnet"[^>]*>/)?.[0] ?? '';
      assert.ok(tag.includes(`value="${printable.slug}"`), `${route}: offers ${printable.slug}, got ${tag}`);
    }
  }
});
