/*!
 * video.js@10 has no player. Unversioned CDN URLs such as https://unpkg.com/video.js/dist/video.min.js follow npm's
 * `latest` tag, so they now reach this file instead of Video.js 8. It loads the same file from video.js@8 on the same
 * CDN. Pin video.js@8 in your CDN URLs to skip this redirect.
 */
// Video.js 8 supports engines that predate ES2015, such as old smart TV browsers, so this file stays ES5.
(function () {
  var script = document.currentScript;
  var path = '__VIDEOJS_8_DIST_PATH__';
  var match = script && /\/video\.js(@[^/]*)?\/dist\//.exec(script.src);
  var src = match
    ? script.src.slice(0, match.index) + '/video.js@8/dist/' + path
    : 'https://cdn.jsdelivr.net/npm/video.js@8/dist/' + path;
  var nonce = script && script.nonce;
  var code = null;

  if (!window.__videojs8CdnRedirectWarned) {
    window.__videojs8CdnRedirectWarned = true;
    console.warn(
      'Video.js: you are using an unversioned video.js CDN URL which will break in the next major version update. ' +
        'To avoid a broken player, pin the CDN URL to your current major version, for example ' +
        src +
        '. Or upgrade to the latest version: https://videojs.org/docs/framework/html/guides/migrate-from-video-js-8.'
    );
  }

  // A parser-inserted script: v8's tag runs right after this one, before the page's next script. Browsers ignore the
  // write when page code inserted this script with `async = false`, so only a tag that appeared ends the redirect.
  if (script && !script.async && !script.defer && document.readyState === 'loading') {
    var scripts = document.getElementsByTagName('script');
    var count = scripts.length;

    document.write('<script src="' + src + '"' + (nonce ? ' nonce="' + nonce + '"' : '') + '></script>');

    if (scripts.length > count) return;
  }

  // Loaded async, deferred, or by page code: v8 must run before this file's load event, because pages wait for that
  // event to call `videojs()`. Indirect eval runs it in global scope, as a script tag would.
  try {
    var xhr = new XMLHttpRequest();

    xhr.open('GET', src, false);
    xhr.send();

    if (xhr.status === 200) code = xhr.responseText;
    // oxlint-disable-next-line no-unused-vars
  } catch (error) {
    // A Content Security Policy or permissions policy blocked the request. The script tag below still loads v8.
  }

  if (code !== null) {
    try {
      // oxlint-disable-next-line no-eval
      (0, eval)(code + '\n//# sourceURL=' + src);
      return;
    } catch (error) {
      // A Content Security Policy that blocks eval throws EvalError. Anything else came from v8 itself.
      if (!(error instanceof EvalError)) throw error;
    }
  }

  // v8 still loads, but after this file's load event.
  var fallback = document.createElement('script');

  fallback.src = src;
  fallback.async = false;

  if (nonce) fallback.nonce = nonce;

  document.head.appendChild(fallback);
})();
