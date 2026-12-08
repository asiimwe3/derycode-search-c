/* DeryCode Search — Chrome-style result list + in-app page viewer.
   Loaded before the main app script so renderMessages() can use it. */
(function () {
  var STOP = { the: 1, a: 1, an: 1, is: 1, are: 1, how: 1, to: 1, of: 1, in: 1, on: 1, at: 1,
    for: 1, with: 1, from: 1, by: 1, about: 1, and: 1, or: 1, what: 1, who: 1, why: 1, when: 1,
    where: 1, do: 1, does: 1, i: 1, my: 1, me: 1, you: 1, your: 1, it: 1, its: 1, this: 1, that: 1,
    best: 1, top: 1, latest: 1, today: 1, near: 1, vs: 1, be: 1, can: 1 };

  function tokens(q) {
    return String(q || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
      .filter(function (w) { return w.length > 2 && !STOP[w]; }).slice(0, 10);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function highlight(text, toks) {
    var out = esc(text);
    if (!toks || !toks.length) return out;
    var parts = toks.filter(function (t) { return t.length > 2; })
      .map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
    if (!parts.length) return out;
    try {
      out = out.replace(new RegExp('(' + parts.join('|') + ')', 'gi'), '<b>$1</b>');
    } catch (e) {}
    return out;
  }

  function hostOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
  }

  function crumb(r) {
    if (r.displayUrl) {
      var d = r.displayUrl, i = d.indexOf(' › ');
      if (i > -1) return '<b>' + esc(d.slice(0, i)) + '</b>' + esc(d.slice(i));
      return '<b>' + esc(d) + '</b>';
    }
    return '<b>' + esc(hostOf(r.url)) + '</b>';
  }

  function favicon(domain) {
    var letter = esc((domain || '?').charAt(0).toUpperCase());
    if (!domain) return '<span class="dc-fav">' + letter + '</span>';
    return '<span class="dc-fav">' + letter +
      '<img src="https://' + esc(domain) + '/favicon.ico" alt="" loading="lazy" onerror="this.remove()">' +
      '</span>';
  }

  function tagOf(r) {
    var label = r.sourceLabel || r.source || r.engine || 'Web';
    if (r.alsoFrom && r.alsoFrom.length) label += ' +' + r.alsoFrom.length;
    return '<span class="dc-tag">' + esc(label) + '</span>';
  }

  function card(r, toks) {
    var domain = r.domain || hostOf(r.url);
    var title = r.title || r.url;
    var snip = r.content || '';
    var html = '<div class="dc-res">';
    var bm = (typeof window.bmBtn === 'function') ? window.bmBtn(r.url, title, r.engine || 'web') : '';
    html += '<div class="dc-head">' + favicon(domain) +
      '<span class="dc-crumb">' + crumb(r) + '</span>' + tagOf(r) + bm + '</div>';
    html += '<a class="dc-title" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer" ' +
      'data-u="' + esc(encodeURIComponent(r.url)) + '" data-t="' + esc(encodeURIComponent(title)) + '" ' +
      'data-d="' + esc(encodeURIComponent(domain)) + '" data-s="' + esc(encodeURIComponent(r.sourceLabel || r.source || 'Web')) + '" ' +
      'onclick="return dcOpenFrom(this)">' + highlight(title, toks) + '</a>';
    if (snip) html += '<p class="dc-snip">' + highlight(snip.slice(0, 320), toks) + '</p>';
    if (r.published) html += '<div class="dc-sub">' + esc(String(r.published).replace(/^[A-Za-z]{3}, /, '').replace(/ GMT$/, '')) + '</div>';
    html += '<a class="dc-open" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">Open site &#8599;</a>';
    html += '</div>';
    return html;
  }

  function adCard(ad) {
    if (!ad || !ad.title) return '';
    var domain = hostOf(ad.url);
    return '<div class="dc-res dc-ad">' +
      '<div class="dc-head">' + favicon(domain) + '<span class="dc-crumb"><b>' + esc(domain) + '</b></span>' +
      '<span class="dc-tag">Ad</span></div>' +
      '<a class="dc-title" href="/api/search?action=click&id=' + esc(ad.id) + '" target="_blank" rel="noopener">' + esc(ad.title) + '</a>' +
      (ad.description ? '<p class="dc-snip">' + esc(ad.description) + '</p>' : '') +
      (ad.business ? '<div class="dc-sub">' + esc(ad.business) + '</div>' : '') +
      '</div>';
  }

  // Build the whole results block: count line, source chips, then cards.
  function dcResults(results, limit, ads, meta, query) {
    results = results || [];
    if (!results.length) return '';
    var toks = tokens(query || (meta && meta.query) || '');
    var n = Math.min(results.length, limit || 20);
    var html = '<div class="search-section">';
    html += '<div class="dc-count">About ' + (meta && meta.count ? meta.count : results.length) + ' results' +
      (meta && meta.time ? ' (' + esc(meta.time) + ' seconds)' : '') + '</div>';

    var srcs = [];
    results.slice(0, n).forEach(function (r) {
      var l = r.sourceLabel || r.source || r.engine;
      if (l && srcs.indexOf(l) === -1) srcs.push(l);
    });
    if (srcs.length > 1) {
      html += '<div class="dc-chips">' + srcs.slice(0, 8).map(function (s) {
        return '<span class="dc-chip">' + esc(s) + '</span>';
      }).join('') + '</div>';
    }

    html += '<div class="dc-results">';
    var adUsed = false;
    for (var i = 0; i < n; i++) {
      html += card(results[i], toks);
      if (!adUsed && ads && ads.length && i === 2) { html += adCard(ads[0]); adUsed = true; }
    }
    html += '</div></div>';
    return html;
  }

  /* ---------- in-app page viewer ---------- */

  var viewer = null, lastFocus = null, viewStack = [];

  function ensureViewer() {
    if (viewer) return viewer;
    viewer = document.createElement('div');
    viewer.id = 'dc-viewer';
    viewer.innerHTML =
      '<div class="dcv-bar">' +
      '<button class="dcv-back" type="button" aria-label="Close" onclick="dcClosePage()">&#8592;</button>' +
      '<div class="dcv-url"><div class="t" id="dcv-title">Opening…</div><div class="u" id="dcv-url"></div></div>' +
      '<a class="dcv-act" id="dcv-orig" href="#" target="_blank" rel="noopener noreferrer">Open original</a>' +
      '<button class="dcv-act" type="button" onclick="dcCopyPage()">Copy link</button>' +
      '</div>' +
      '<div class="dcv-body"><div class="dcv-inner" id="dcv-inner"></div></div>';
    document.body.appendChild(viewer);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && viewer.classList.contains('open')) dcClosePage();
    });
    return viewer;
  }

  function skeleton() {
    var out = '<div class="dcv-skel" style="width:70%;height:22px;margin-top:24px"></div>';
    for (var i = 0; i < 7; i++) {
      out += '<div class="dcv-skel" style="width:' + (92 - (i % 3) * 8) + '%"></div>';
    }
    return out;
  }

  function renderBlocks(d) {
    var html = '';
    if (d.ogImage && /^https?:/i.test(d.ogImage)) {
      html += '<img class="dcv-img" src="' + esc(d.ogImage) + '" alt="" onerror="this.remove()">';
    }
    html += '<h1 class="dcv-h1">' + esc(d.title || d.siteName || 'Page') + '</h1>';
    var bits = [];
    if (d.siteName) bits.push('<span>' + esc(d.siteName) + '</span>');
    if (d.byline) bits.push('<span>' + esc(d.byline) + '</span>');
    if (d.published) bits.push('<span>' + esc(String(d.published).slice(0, 24)) + '</span>');
    if (d.readingMinutes) bits.push('<span>' + d.readingMinutes + ' min read</span>');
    if (bits.length) html += '<div class="dcv-meta">' + bits.join('') + '</div>';

    (d.blocks || []).forEach(function (b) {
      var t = esc(b.text);
      if (b.type === 'h1') html += '<h2 class="dcv-h2">' + t + '</h2>';
      else if (b.type === 'h2') html += '<h2 class="dcv-h2">' + t + '</h2>';
      else if (b.type === 'h3') html += '<h3 class="dcv-h3">' + t + '</h3>';
      else if (b.type === 'li') html += '<div class="dcv-li">' + t + '</div>';
      else if (b.type === 'quote') html += '<blockquote class="dcv-quote">' + t + '</blockquote>';
      else if (b.type === 'pre') html += '<pre class="dcv-pre">' + t + '</pre>';
      else html += '<p class="dcv-p">' + t + '</p>';
    });

    if (d.links && d.links.length) {
      html += '<div class="dcv-links"><h4>Links on this page</h4>';
      d.links.slice(0, 8).forEach(function (l) {
        html += '<a class="dcv-link" data-u="' + esc(encodeURIComponent(l.url)) + '" ' +
          'data-t="' + esc(encodeURIComponent(l.text)) + '" onclick="return dcOpenLink(this)">' + esc(l.text) + '</a>';
      });
      html += '</div>';
    }
    return html;
  }

  window.dcOpenPage = function (url, title, domain, source) {
    if (!url) return false;
    ensureViewer();
    lastFocus = document.activeElement;
    viewer.classList.add('open');
    document.body.style.overflow = 'hidden';
    viewStack.push({ url: url, title: title, domain: domain, source: source });

    var t = document.getElementById('dcv-title');
    var u = document.getElementById('dcv-url');
    var inner = document.getElementById('dcv-inner');
    var orig = document.getElementById('dcv-orig');
    t.textContent = title || url;
    u.textContent = (domain ? domain + ' · ' : '') + (source ? source : '');
    orig.href = url;
    inner.innerHTML = skeleton();

    fetch('/api/scrape?url=' + encodeURIComponent(url))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        d = d || {};
        if (d.error) {
          inner.innerHTML = '<div class="dcv-notice"><b>This page could not be opened inside DeryCode.</b><br>' +
            esc(d.error) + '. Use “Open original” above to view it in your browser.</div>' +
            '<p class="dcv-p" style="color:#8f8f8f">' + esc(url) + '</p>';
          return;
        }
        if (d.title) { t.textContent = d.title; }
        u.textContent = (d.finalUrl || url);
        if (d.blocked || !d.readable) {
          inner.innerHTML = '<h1 class="dcv-h1">' + esc(d.title || title || url) + '</h1>' +
            '<div class="dcv-notice"><b>' + esc(d.siteName || domain || 'This site') + ' does not allow its pages to be read here.</b><br>' +
            'It blocks automated readers (Cloudflare or a login wall). Tap <b>Open original</b> to read it in your browser; ' +
            'DeryCode still keeps the source label so you know where it came from.</div>' +
            '<p class="dcv-p" style="color:#8f8f8f;word-break:break-all">' + esc(url) + '</p>';
          return;
        }
        inner.innerHTML = renderBlocks(d);
        var body = viewer.querySelector('.dcv-body');
        if (body) body.scrollTop = 0;
      })
      .catch(function () {
        inner.innerHTML = '<div class="dcv-notice"><b>Could not reach that page.</b><br>' +
          'Check the connection, or tap <b>Open original</b> to open it directly.</div>';
      });
    return false;
  };

  window.dcOpenFrom = function (el) {
    try {
      return window.dcOpenPage(
        decodeURIComponent(el.getAttribute('data-u')),
        decodeURIComponent(el.getAttribute('data-t') || ''),
        decodeURIComponent(el.getAttribute('data-d') || ''),
        decodeURIComponent(el.getAttribute('data-s') || '')
      );
    } catch (e) { return true; }
  };

  window.dcOpenLink = function (el) {
    try {
      return window.dcOpenPage(
        decodeURIComponent(el.getAttribute('data-u')),
        decodeURIComponent(el.getAttribute('data-t') || ''),
        hostOf(decodeURIComponent(el.getAttribute('data-u'))), 'Link');
    } catch (e) { return true; }
  };

  window.dcClosePage = function () {
    if (!viewer) return;
    viewer.classList.remove('open');
    document.body.style.overflow = '';
    viewStack.pop();
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
  };

  window.dcCopyPage = function () {
    var u = document.getElementById('dcv-orig');
    if (!u || !u.href) return;
    try {
      navigator.clipboard.writeText(u.href);
      var b = document.querySelector('#dc-viewer .dcv-act:nth-of-type(2)');
      if (b) { var old = b.textContent; b.textContent = 'Copied'; setTimeout(function () { b.textContent = old; }, 1400); }
    } catch (e) {}
  };

  window.dcResults = dcResults;
})();
