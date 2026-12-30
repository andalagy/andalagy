const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const window = {
  AppUtils: {
    lower: (text) => text.toLowerCase(),
    toUrl: (path) => path,
    protectedContentView: ({ renderContent }) => renderContent()
  }
};
vm.runInNewContext(fs.readFileSync('src/scripts.js', 'utf8'), { window });
const detailSource = fs.readFileSync('src/pages/script-detail.js', 'utf8');
vm.runInNewContext(detailSource, { window });
window.APP_DATA = { scripts: window.SCRIPTS_DATA };

assert.deepEqual(Array.from(window.SCRIPTS_DATA, ({ slug }) => slug),
  ['without-trembling', 'absence', 'ride-home', 'keep-it-simple']);
const scripts = Object.fromEntries(window.SCRIPTS_DATA.map((script) => [script.slug, script]));
assert.equal(scripts.absence.year, '2026');
assert.equal(scripts['ride-home'].year, '2025');
assert.equal(scripts['keep-it-simple'].year, '2024');

for (const script of window.SCRIPTS_DATA) {
  assert.equal(script.password, '');
  const detail = window.WorkPages.scriptDetailView(script.slug);
  assert.ok(detail.includes(`<h1>${script.title}</h1>`));
  assert.doesNotMatch(detail, /undefined|null|under development/);
  assert.equal(script.pdfUrl, `/src/scripts/${script.slug}.pdf`);
  assert.doesNotMatch(detail, /data-optional-pdf|script unavailable/);
  assert.ok(detail.includes(`data-pdf-src="${script.pdfUrl}"`));
  assert.match(detail, /data-script-page-total hidden/);
  assert.match(detail, /download pdf/);
}

const detail = window.WorkPages.scriptDetailView('without-trembling');
assert.match(detail, /<h1>without trembling<\/h1>/);
assert.match(detail, /data-pdf-src="\/src\/scripts\/without-trembling.pdf"/);
assert.doesNotMatch(detail, /script-synopsis| · |\d{4}/);

function readerWithFetch(fetch) {
  const window = {};
  vm.runInNewContext(detailSource, { window, fetch, TextDecoder });
  return window.WorkPages.fetchScreenplayPdf;
}

test('a later upload loads directly from the configured URL without a file list', async () => {
  const src = scripts['without-trembling'].pdfUrl;
  const original = fs.readFileSync(`.${src}`);
  const requests = [];
  const load = readerWithFetch(async (url) => {
    requests.push(url);
    return requests.length === 1 ? new Response(null, { status: 404 }) : new Response(original);
  });
  assert.equal((await load(src)).error, 'script unavailable.');
  const { data } = await load(src);
  assert.deepEqual(requests, [src, src]);
  assert.ok(original.equals(data));
});

test('network errors and successful HTML fallbacks are distinct from missing PDFs', async () => {
  const src = scripts.absence.pdfUrl;
  const offline = readerWithFetch(async () => { throw new TypeError('offline'); });
  const serverError = readerWithFetch(async () => new Response(null, { status: 503 }));
  const fallback = readerWithFetch(async () => new Response('<!doctype html><title>redirecting</title>'));
  assert.equal((await offline(src)).error, 'script could not be loaded.');
  assert.equal((await serverError(src)).error, 'script could not be loaded.');
  assert.equal((await fallback(src)).error, 'invalid pdf response.');
});

const application = fs.readFileSync('script.js', 'utf8');
assert.doesNotMatch(application, /available\.txt|screenplayUploaded/);
assert.match(application, /detailPageCount\.textContent = `\$\{pdf\.numPages\}/);
assert.match(application, /pdf\.numPages === 1 \? 'page' : 'pages'/);

const listingRenderer = fs.readFileSync('src/pages/scripts.js', 'utf8');
assert.doesNotMatch(listingRenderer, /pageCount|\.year/);
