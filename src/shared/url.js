// Analyse des adresses et des requêtes saisies dans VEYRO Gold.
(function (root) {
  function toAddress(input) {
    const text = String(input).trim();
    if (!text || /\\s/.test(text)) return null;
    const hasScheme = /^https?:\\/\\//i.test(text);
    const local = /^(localhost|127\\.0\\.0\\.1)(:\\d+)?([/?#]|$)/i.test(text);
    try {
      const url = new URL(hasScheme ? text : (local ? 'http://' : 'https://') + text);
      if (!hasScheme && !local && !url.hostname.includes('.')) return null;
      return url.href;
    } catch { return null; }
  }

  // Les recherches sont traitées par VEYRO Search dans renderer.js.
  // Cette fonction ne construit volontairement aucune URL DuckDuckGo/externe.
  function toSearch(query) {
    const text = String(query).trim();
    return text || null;
  }

  const api = { toAddress, toSearch };
  if (typeof module !== 'undefined') module.exports = api;
  else root.veyroUrl = api;
})(this);
