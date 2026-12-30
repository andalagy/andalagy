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

const existing = {
  '4uJzOTmVHKQ': 'northern mockingbird',
  qaAV4v811j8: 'the man who waters concrete',
  '-vp76Gp6zoI': 'bohemian rhapsody',
  '9pLS3b_b_oM': 'echoes of tomorrow'
};

assert.equal(window.FILMS_DATA[0].youtubeId, 'HwtX4LI5VvI');
assert.deepEqual(
  Array.from(window.FILMS_DATA.slice(1), ({ youtubeId, title }) => [youtubeId, title]),
  Object.entries(existing)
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

test('the new film uses the original YouTube title when available', async () => {
  const id = window.FILMS_DATA[0].youtubeId;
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

test('missing metadata leaves the player and watch link available without empty separators', () => {
  window.AppUtils = {
    lower: (text) => String(text || '').toLowerCase(),
    cleanVideoId: window.YouTubeUtils.cleanVideoId,
    protectedContentView: ({ renderContent }) => renderContent()
  };
  window.APP_DATA = { films: window.FILMS_DATA };
  runBrowserScript('src/pages/film-detail.js', window);
  const detail = window.WorkPages.filmDetailView('HwtX4LI5VvI');
  assert.match(detail, /data-film-embed-mount/);
  assert.match(detail, /href="https:\/\/www.youtube.com\/watch\?v=HwtX4LI5VvI"/);
  assert.doesNotMatch(detail, /undefined|null| · |under development/);
});

console.log(`verified ${window.FILMS_DATA.length} youtube embed configurations`);
