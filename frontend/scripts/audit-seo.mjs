import { readFile, access } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const root = 'dist/juvo/browser';
const sitemap = new JSDOM(await readFile(join(root, 'sitemap.xml'), 'utf8'), { contentType: 'application/xml' }).window.document;
const urls = [...sitemap.querySelectorAll('url > loc')].map(el => new URL(el.textContent));
const docs = new Map();
const titles = new Set();
const descriptions = new Set();
const external = new Set();
for (const url of urls) {
  assert.equal(url.origin, 'https://juvos.store');
  const html = await readFile(join(root, url.pathname, 'index.html'), 'utf8');
  const doc = new JSDOM(html).window.document;
  docs.set(url.pathname, doc);
  assert.equal(doc.querySelectorAll('title').length, 1);
  assert.ok(!titles.has(doc.title), 'Duplicate title: ' + doc.title);
  titles.add(doc.title);
  const descriptionsTags = doc.querySelectorAll('meta[name="description"]');
  assert.equal(descriptionsTags.length, 1);
  const description = descriptionsTags[0].content;
  assert.ok(description && !descriptions.has(description), 'Duplicate description: ' + url);
  descriptions.add(description);
  assert.equal(doc.querySelectorAll('main h1').length, 1, 'H1: ' + url);
  assert.equal(doc.querySelectorAll('link[rel="canonical"]').length, 1);
  assert.equal(doc.querySelector('link[rel="canonical"]').href, url.href);
  assert.equal(doc.querySelectorAll('meta[name="robots"]').length, 1);
  assert.ok(!doc.querySelector('meta[name="robots"]').content.includes('noindex'));
  for (const key of ['og:title', 'og:description', 'og:url', 'og:image', 'og:site_name']) {
    assert.equal(doc.querySelectorAll('meta[property="' + key + '"]').length, 1, key);
  }
  const graph = JSON.parse(doc.querySelector('#juvo-schema').textContent)['@graph'];
  assert.ok(graph.some(x => x['@type'] === 'WebPage'));
  assert.ok(graph.some(x => x['@type'] === 'WebSite' && x.alternateName === 'JUVOS Digital Product Studio'));
}
for (const [path, doc] of docs) {
  for (const link of doc.querySelectorAll('a[href], img[src]')) {
    const value = link.getAttribute(link.tagName === 'IMG' ? 'src' : 'href');
    const url = new URL(value, 'https://juvos.store' + path);
    if (!['http:', 'https:'].includes(url.protocol)) continue;
    if (url.origin !== 'https://juvos.store') { external.add(url.origin); continue; }
    const target = docs.get(url.pathname.replace(/\/$/, '') || '/');
    if (target) {
      if (url.hash) assert.ok(target.getElementById(decodeURIComponent(url.hash.slice(1))), 'Missing anchor ' + url + ' from ' + path);
    } else {
      await access(join(root, decodeURIComponent(url.pathname)));
    }
  }
  for (const img of doc.querySelectorAll('img')) {
    assert.ok(img.hasAttribute('alt') && img.hasAttribute('width') && img.hasAttribute('height'), 'Image dimensions/alt: ' + path);
  }
}
const robots = await readFile(join(root, 'robots.txt'), 'utf8');
assert.ok(robots.includes('Sitemap: https://juvos.store/sitemap.xml'));
console.log('Validated ' + docs.size + ' pages, metadata, schema, local links, anchors, images, sitemap and robots.');
console.log('External origins requiring live checks: ' + [...external].join(', '));
