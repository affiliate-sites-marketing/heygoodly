/* HeyGoodly Ads & Social Attribution Tracker (track.js) */
(function () {
  if (typeof window === 'undefined') return;
  try {
    var params = new URLSearchParams(window.location.search);
    var keys = ['fbclid', 'ttclid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'sp_id'];
    var data = {};
    var hasSignal = false;
    keys.forEach(function (k) {
      var v = params.get(k);
      if (v) {
        data[k] = v;
        hasSignal = true;
      }
    });

    function getCookie(name) {
      var m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
      return m ? decodeURIComponent(m[1]) : '';
    }

    var fbp = getCookie('_fbp');
    var fbc = getCookie('_fbc') || (data.fbclid ? 'fb.1.' + Date.now() + '.' + data.fbclid : '');
    if (fbc && !getCookie('_fbc')) {
      document.cookie = '_fbc=' + encodeURIComponent(fbc) + '; path=/; max-age=7776000; SameSite=Lax';
    }

    var host = window.location.hostname || '';
    var isLp = host.indexOf('lp.') === 0;
    if (hasSignal || isLp) {
      var payload = {
        socialPostId: data.sp_id ? Number(data.sp_id) : null,
        sourceDomain: host,
        landingPage: isLp,
        utmSource: data.utm_source || null,
        utmMedium: data.utm_medium || null,
        utmCampaign: data.utm_campaign || null,
        utmContent: data.utm_content || null,
        fbclid: data.fbclid || null,
        fbc: fbc || null,
        fbp: fbp || null,
        ttclid: data.ttclid || null,
        landingUrl: window.location.href,
      };
      fetch('/api/v1/tracking/view', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(function () {});
    }

    // Propagate tracking params onto outbound /go/* and /out/* links
    if (hasSignal) {
      document.addEventListener('click', function (e) {
        var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!a) return;
        var href = a.getAttribute('href') || '';
        if (href.indexOf('/go/') === -1 && href.indexOf('/out/') === -1) return;
        try {
          var u = new URL(href, window.location.origin);
          keys.forEach(function (k) {
            if (data[k] && !u.searchParams.has(k)) u.searchParams.set(k, data[k]);
          });
          a.setAttribute('href', u.pathname + u.search);
        } catch (_) {}
      });
    }
  } catch (_) {}
})();
