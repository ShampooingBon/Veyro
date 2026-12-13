function parseDirectives(value = '') {
  const result = { noindex: false, nofollow: false };
  for (const raw of String(value).split(/[;,]/)) {
    const token = raw.trim().toLowerCase().split(/[=\s]/, 1)[0];
    if (token === 'none') {
      result.noindex = true;
      result.nofollow = true;
    }
    if (token === 'noindex') result.noindex = true;
    if (token === 'nofollow') result.nofollow = true;
  }
  return result;
}

function combine(...values) {
  return values.reduce((all, value) => {
    const next = parseDirectives(value);
    all.noindex ||= next.noindex;
    all.nofollow ||= next.nofollow;
    return all;
  }, { noindex: false, nofollow: false });
}

module.exports = { parseDirectives, combine };
