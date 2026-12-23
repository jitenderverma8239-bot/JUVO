import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
const paths = ['', 'services', 'pricing', 'start-a-project', 'about', 'contact', 'company-information', 'privacy-policy', 'terms-and-conditions', 'reviews', 'case-studies'];
for (const path of paths) {
  const html = await readFile('dist/juvo/browser/' + (path ? path + '/' : '') + 'index.html', 'utf8');
  const doc = new JSDOM(html).window.document;
  assert.equal(doc.querySelector('link[rel="canonical"]')?.getAttribute('href'), 'https://juvos.store/' + path);
  assert.ok(doc.querySelector('main h1'), 'Missing heading: ' + path);
  const graph = JSON.parse(doc.getElementById('juvo-schema').textContent)['@graph'];
  assert.ok(graph.some(item => item['@type'] === 'Organization'));
  assert.ok(doc.querySelector('meta[name="description"]')?.content);
}
console.log('SEO checks passed for ' + paths.length + ' pages.');
