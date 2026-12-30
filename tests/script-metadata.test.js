const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const window = {
  AppUtils: {
    lower: (text) => text.toLowerCase(),
    toUrl: (path) => path,
    protectedContentView: ({ renderContent }) => renderContent()
  }
};
vm.runInNewContext(fs.readFileSync('src/scripts.js', 'utf8'), { window });
vm.runInNewContext(fs.readFileSync('src/pages/script-detail.js', 'utf8'), { window });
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
  if (!fs.existsSync(`.${script.pdfUrl}`)) assert.match(detail, /data-optional-pdf/);
  assert.ok(detail.includes(`data-pdf-src="${script.pdfUrl}"`));
  assert.match(detail, /data-script-page-total hidden/);
  assert.match(detail, /download pdf/);
}

const pending = window.WorkPages.scriptDetailView('without-trembling');
assert.match(pending, /<h1>without trembling<\/h1>/);
assert.match(pending, /data-pdf-src="\/src\/scripts\/without-trembling.pdf"/);
assert.doesNotMatch(pending, /script-synopsis| · |\d{4}/);

const application = fs.readFileSync('script.js', 'utf8');
assert.match(application, /detailPageCount\.textContent = `\$\{pdf\.numPages\}/);
assert.match(application, /pdf\.numPages === 1 \? 'page' : 'pages'/);

const listingRenderer = fs.readFileSync('src/pages/scripts.js', 'utf8');
assert.doesNotMatch(listingRenderer, /pageCount|\.year/);
