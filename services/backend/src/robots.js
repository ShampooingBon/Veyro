const { safeGet } = require('./safe');
const robotsParser = require('robots-parser');

const cache = new Map();
const AGENT = 'VEYROBot';

async function rulesFor(pageUrl) {
  const page = new URL(pageUrl);
  const robotsUrl = page.origin + '/robots.txt';
  const cached = cache.get(robotsUrl);
  if (cached && cached.until > Date.now()) return cached.rules;
  let content = '';
  try {
    const response = await safeGet(robotsUrl, /text\/plain|application\/octet-stream/i);
    if (response.status === 200) content = response.body;
  } catch (error) {
    console.warn('[VEYRO robots]', robotsUrl, error.message);
    // En cas d'erreur réseau, ne pas explorer par prudence.
    content = 'User-agent: *\nDisallow: /';
  }
  const rules = robotsParser(robotsUrl, content);
  cache.set(robotsUrl, { rules, until: Date.now() + 15 * 60 * 1000 });
  return rules;
}

module.exports = { rulesFor, AGENT };
