// Réglages et analyse des adresses (utilisé par l'interface et les tests)
(function (root) {
  // Provisoire : remplacer par VEYRO Search quand il existera.
  const SEARCH_URL = 'https://duckduckgo.com/?q=';

  function toAddress(input) {
    const text = String(input).trim();
    if (!text || /\s/.test(text)) return null;
    const hasScheme = /^https?:\/\//i.test(text);
    const local = /^(localhost|127\.0\.0\.1)(:\d+)?([/?#]|$)/i.test(text);
    try {
      const url = new URL(hasScheme ? text : (local ? 'http://' : 'https://') + text);
      if (!hasScheme && !local && !url.hostname.includes('.')) return null;
      return url.href;
    } catch { return null; }
  }
  function toSearch(query) {
    const text = String(query).trim();
    return text ? SEARCH_URL + encodeURIComponent(text) : null;
  }
  const api = { toAddress, toSearch };
  if (typeof module !== 'undefined') module.exports = api;
  else root.veyroUrl = api;
})(this);
