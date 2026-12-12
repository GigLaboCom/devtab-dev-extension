// Before the first paint (D94, as theme-boot.js does for the theme): a plain synchronous script in <head> that puts the
// font settings from their copy in localStorage on <html> — the code font, its ligatures, the interface text size —, so
// a page never draws a frame in another font or size. It mirrors normalizeFontPrefs of src/shared/fonts/model.ts
// (src/shared/fonts/fontsBoot.test.ts holds the two together); the real settings come from chrome.storage a moment later
// (src/shared/fonts/store.ts).
(function () {
  var fonts = ['jetbrains-mono', 'ibm-plex-mono', 'fira-code', 'source-code-pro', 'cascadia-code', 'hack'];
  var scales = [90, 100, 112.5, 125];
  var prefs = { codeFamily: 'jetbrains-mono', ligatures: false, uiScale: 100 };
  try {
    var cached = JSON.parse(window.localStorage.getItem('fonts-cache') || 'null');
    if (cached && typeof cached === 'object') {
      if (fonts.indexOf(cached.codeFamily) >= 0) prefs.codeFamily = cached.codeFamily;
      if (typeof cached.ligatures === 'boolean') prefs.ligatures = cached.ligatures;
      if (scales.indexOf(cached.uiScale) >= 0) prefs.uiScale = cached.uiScale;
    }
  } catch (ignored) {
    // no copy yet, or no localStorage: the defaults
  }
  var root = document.documentElement;
  root.setAttribute('data-code-font', prefs.codeFamily);
  root.setAttribute('data-code-ligatures', prefs.ligatures ? 'on' : 'off');
  root.setAttribute('data-ui-scale', String(prefs.uiScale));
})();
