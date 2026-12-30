//render individual film detail pages
(function () {
  function filmDetailView(id) {
    const films = window.APP_DATA?.films || [];
    const cleanId = window.AppUtils.cleanVideoId(id);
    if (!cleanId) return `<section class="page-section"><h1>film not found</h1></section>`;

    const film = films.find((item) => window.AppUtils.cleanVideoId(item.youtubeId) === cleanId);
    if (!film) return `<section class="page-section"><h1>film not found</h1></section>`;

    return window.AppUtils.protectedContentView({
      item: film,
      type: 'film',
      id: cleanId,
      renderContent: () => filmContentView(film, cleanId)
    });
  }

  function filmContentView(film, cleanId) {
    const urls = window.YouTubeUtils.getVideoUrls(cleanId);
    const { lower } = window.AppUtils;
    const metadata = [film.year, film.runtime, film.role]
      .filter(Boolean)
      .map((value) => `<span class="meta-item">${lower(value)}</span>`)
      .join(' · ');
    return `<section class="page-section detail" data-anim-key="film:${cleanId}:section" data-reveal="section">
      <div class="player-wrap" data-player-wrap data-film-id="${cleanId}" data-anim-key="film:${cleanId}:player" data-reveal="section">
        <div class="player-ratio">
          <div data-film-embed-mount></div>
        </div>
        <a class="player-watch-link" target="_blank" rel="noopener noreferrer" href="${urls.watch}">view on youtube</a>
      </div>
      <h1 data-film-title data-anim-key="film:${cleanId}:title" data-reveal="heading"${film.title ? '' : ' hidden'}>${lower(film.title)}</h1>
      ${film.statement ? `<p data-anim-key="film:${cleanId}:statement" data-reveal="text">${lower(film.statement)}</p>` : ''}
      ${metadata ? `<div class="detail-meta-static" data-no-reveal><p class="meta">${metadata}</p></div>` : ''}
    </section>`;
  }

  window.WorkPages = window.WorkPages || {};
  window.WorkPages.filmDetailView = filmDetailView;
})();
