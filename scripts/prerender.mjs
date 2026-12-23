import { JSDOM, VirtualConsole } from 'jsdom';
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const root = 'dist/juvo/browser';
const template = await readFile(join(root, 'index.html'), 'utf8');
const files = await readdir(root);
const main = files.find(file => /^main-.*\.js$/.test(file));
if (!main) throw new Error('Missing Angular browser bundle');
const bundle = await readFile(join(root, main), 'utf8');
const paths = ['', 'work', 'work/juvos-studio', 'work/finance-interface', 'work/learning-experience', 'services', 'pricing', 'start-a-project', 'about', 'contact', 'company-information', 'privacy-policy', 'terms-and-conditions', 'reviews', 'case-studies'];
const imageEntries = [];
for (const path of paths) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', error => errors.push(error.message));
  virtualConsole.on('error', (...args) => errors.push(args.join(' ')));
  const dom = new JSDOM(template, { url: 'https://juvos.store/' + path, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole });
  const intro = dom.window.document.getElementById('juvo-splash')?.cloneNode(true);
  dom.window.scrollTo = () => {};
  dom.window.eval(bundle);
  const expected = 'https://juvos.store/' + path;
  const deadline = Date.now() + 5000;
  while ((!dom.window.document.querySelector('app-root main h1') ||
    dom.window.document.querySelector('link[rel="canonical"]')?.href !== expected) && Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  if (dom.window.document.querySelector('link[rel="canonical"]')?.href !== expected) throw new Error('Canonical not ready: ' + path);
  const doc = dom.window.document;
  const app = doc.querySelector('app-root');
  if (!app?.querySelector('main') || errors.length) throw new Error('Render failed for ' + path + ': ' + errors.join('; '));
  const images = [...new Set([...doc.querySelectorAll('img[alt]:not([alt=""])')]
    .map(img => img.getAttribute('src'))
    .filter(src => src && src.startsWith('/'))
    .map(src => new URL(src, 'https://juvos.store').href))];
  imageEntries.push({ path, images });
  doc.getElementById('juvo-splash')?.remove();
  doc.documentElement.classList.remove('intro-ready');
  app.removeAttribute('inert');
  if (intro) app.before(intro);
  const dir = join(root, path);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'index.html'), dom.serialize());
  dom.window.close();
  console.log('Prerendered /' + path);
}
const escapeXml = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const urls = imageEntries.map(({ path, images }) =>
  '  <url><loc>https://juvos.store/' + path + '</loc>' +
  images.map(src => '<image:image><image:loc>' + escapeXml(src) + '</image:loc></image:image>').join('') +
  '</url>').join('\n');
await writeFile(join(root, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' + urls + '\n</urlset>\n');

// Admin is a private SPA shell and is excluded from the public sitemap.
await mkdir(join(root, 'admin'), { recursive: true });
const adminShell = template.replace(/<title>.*?<\/title>/, '<title>Admin | JUVOS</title>')
  .replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex, nofollow">');
await writeFile(join(root, 'admin', 'index.html'), adminShell);
