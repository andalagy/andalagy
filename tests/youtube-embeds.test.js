const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

function runBrowserScript(path, window = {}, globals = {}) {
  const context = vm.createContext({ window, URL, ...globals });
  vm.runInContext(fs.readFileSync(path, 'utf8'), context, { filename: path });
  return window;
}

const window = runBrowserScript('youtube-utils.js');
runBrowserScript('src/films.js', window);

const expected = {
  HwtX4LI5VvI: 'job delivered',
  '4uJzOTmVHKQ': 'northern mockingbird',
  qaAV4v811j8: 'the man who waters concrete',
  '-vp76Gp6zoI': 'bohemian rhapsody',
  '9pLS3b_b_oM': 'echoes of tomorrow'
};

assert.deepEqual(
  Array.from(window.FILMS_DATA, ({ youtubeId, title }) => [youtubeId, title]),
  Object.entries(expected)
);

for (const film of window.FILMS_DATA) {
  const { youtubeId } = film;
  assert.equal(film.password, '');
  assert.equal(window.YouTubeUtils.isValidVideoId(youtubeId), true, `${film.title} has an invalid youtube id`);
  assert.equal(window.YouTubeUtils.cleanVideoId(youtubeId), youtubeId);
  const urls = window.YouTubeUtils.getVideoUrls(youtubeId);
  assert.equal(
    window.YouTubeUtils.buildEmbedUrl(youtubeId),
    `https://www.youtube-nocookie.com/embed/${youtubeId}?rel=0&modestbranding=1`
  );
  assert.equal(window.YouTubeUtils.buildWatchUrl(youtubeId), `https://www.youtube.com/watch?v=${youtubeId}`);
  assert.equal(urls.embed, `https://www.youtube-nocookie.com/embed/${youtubeId}?rel=0&modestbranding=1`);
  assert.equal(urls.watch, `https://www.youtube.com/watch?v=${youtubeId}`);
  assert.equal(
    window.YouTubeUtils.getYouTubeThumbnailCandidates(youtubeId)[0],
    `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`
  );
}

const application = fs.readFileSync('script.js', 'utf8');
assert.doesNotMatch(application, /EMBED_LOAD_TIMEOUT|replaceEmbedWithFallback|iframe\.addEventListener\(['"](?:load|error)/);
assert.match(application, /iframe\.src = urls\.embed/);
assert.match(application, /iframe\.loading = 'eager'/);
assert.match(application, /iframe\.referrerPolicy = 'origin'/);
assert.doesNotMatch(application, /youtube(?:-nocookie)?\.com\/embed/);

const detailRenderer = fs.readFileSync('src/pages/film-detail.js', 'utf8');
assert.match(detailRenderer, /window\.YouTubeUtils\.getVideoUrls\(cleanId\)/);
assert.doesNotMatch(detailRenderer, /youtube(?:-nocookie)?\.com\/(?:embed|watch)/);

assert.equal(window.YouTubeUtils.getVideoUrls(' not-an-id '), null);

test('YouTube title lookup remains available for films without a configured title', async () => {
  const id = 'abcdefghijk';
  const { YouTubeUtils } = runBrowserScript('youtube-utils.js', {}, {
    async fetch(url) {
      assert.equal(url.origin + url.pathname, 'https://www.youtube.com/oembed');
      assert.equal(url.searchParams.get('url'), `https://www.youtube.com/watch?v=${id}`);
      assert.equal(url.searchParams.get('format'), 'json');
      return { ok: true, json: async () => ({ title: 'Original Title' }) };
    }
  });
  assert.equal(await YouTubeUtils.fetchVideoTitle(id), 'Original Title');
});

function renderFilmDetail(film) {
  const page = runBrowserScript('src/pages/film-detail.js', {
    YouTubeUtils: window.YouTubeUtils,
    APP_DATA: { films: [film] },
    AppUtils: {
      lower: (text) => String(text || '').toLowerCase(),
      cleanVideoId: window.YouTubeUtils.cleanVideoId,
      protectedContentView: ({ renderContent }) => renderContent()
    }
  });
  return page.WorkPages.filmDetailView(film.youtubeId);
}

test('job delivered renders its configured title, tagline and standard film credits', () => {
  const detail = renderFilmDetail(window.FILMS_DATA[0]);
  assert.match(detail, /<h1 data-film-title[^>]*data-reveal="heading">job delivered<\/h1>/);
  assert.match(detail, /<p [^>]*data-reveal="text">office romance\.<\/p>/);
  assert.ok(detail.includes('<span class="meta-item">2026</span> · <span class="meta-item">5 min</span> · <span class="meta-item">director</span>'));
  assert.match(detail, /href="https:\/\/www.youtube.com\/watch\?v=HwtX4LI5VvI"/);
});

test('missing metadata leaves the player and watch link available without empty separators', () => {
  const detail = renderFilmDetail({ youtubeId: 'abcdefghijk' });
  assert.match(detail, /data-film-embed-mount/);
  assert.match(detail, /href="https:\/\/www.youtube.com\/watch\?v=abcdefghijk"/);
  assert.doesNotMatch(detail, /undefined|null| · |under development/);
});

console.log(`verified ${window.FILMS_DATA.length} youtube embed configurations`);
