/**
 * Runs in the popup where Microsoft sends the player back: hands the answer over to the page
 * that opened it. It has its own file because the CSP of the site blocks inline scripts.
 * nginx caches .js files for a year, so rename it if it ever changes.
 */
(function () {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');

  if (window.opener && !window.opener.closed) {
    window.opener.postMessage(
      {
        type: code ? 'MS_AUTH_CODE' : 'MS_AUTH_ERROR',
        code: code,
        error: params.get('error_description') || params.get('error'),
        state: params.get('state'),
      },
      window.location.origin,
    );
  }

  setTimeout(function () {
    window.close();
  }, 150);
})();
