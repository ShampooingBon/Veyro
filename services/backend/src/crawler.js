const crypto = require('node:crypto');
const cheerio = require('cheerio');
const db = require('./db');
const store = require('./index-store');
const { safeGet, normalize } = require('./safe');
const { rulesFor, AGENT } = require('./robots');
const { combine } = require('./directives');

const MIN_DELAY_MS = Math.max(60_000, Number(process.env.CRAWL_MIN_DELAY_MS || 60_000));
const MAX_DEPTH = 6;
const MAX_BODY_CHARS = 100_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const hostTimes = new Map();

async function waitHost(host) {
  const last = hostTimes.get(host) || 0;
  const wait = Math.max(0, MIN_DELAY_MS - (Date.now() - last));
  if (wait) await sleep(wait);
  hostTimes.set(host, Date.now());
}

async function crawl(item) {
  const url = normalize(item.url);
  if (!url || item.depth > MAX_DEPTH) return;
  const host = new URL(url).host;
  await waitHost(host);

  const rules = await rulesFor(url);
  if (rules.isAllowed(url, AGENT) === false) return;
  const delaySeconds = Number(rules.getCrawlDelay(AGENT) || 0);
  if (delaySeconds > 0) await sleep(Math.min(delaySeconds * 1000, 24 * 60 * 60 * 1000));

  const response = await safeGet(url);
  hostTimes.set(host, Date.now());
  if (response.status >= 300 && response.status < 400) {
    const target = normalize(response.headers.location, url);
    if (target && item.depth < MAX_DEPTH) await store.enqueue(target, item.depth + 1, true);
    return;
  }
  if ([404, 410].includes(response.status)) return;
  if ([429, 503].includes(response.status)) {
    const retry = Number(response.headers['retry-after']);
    await store.retry(url, item.depth, Number.isFinite(retry) && retry > 0 ? Math.min(retry, 86400) : 900);
    return;
  }
  if (response.status !== 200) return;

  const $ = cheerio.load(response.body);
  const robotsMeta = $('meta[name="robots"], meta[name="veyrobot"]').map((_, el) => $(el).attr('content') || '').get();
  const directives = combine(response.headers['x-robots-tag'], ...robotsMeta);
  if (!directives.nofollow && item.depth < MAX_DEPTH) {
    $('a[href]').each((_, el) => {
      const next = normalize($(el).attr('href'), url);
      if (next && new URL(next).host === host) store.enqueue(next, item.depth + 1).catch(console.error);
    });
  }
  if (directives.noindex) return;

  const title = $('title').first().text().trim().slice(0, 300);
  const description = $('meta[name="description"]').attr('content') || '';
  const body = $('body').text().replace(/\s+/g, ' ').trim().slice(0, MAX_BODY_CHARS);
  const hash = crypto.createHash('sha256').update(title + '\n' + description + '\n' + body).digest('hex');
  await store.save({ url, title, description: description.slice(0, 1000), body, hash });
}

async function main() {
  console.log('[VEYRO Crawler] démarré');
  while (true) {
    try {
      const item = await store.claimNext();
      if (!item) {
        await sleep(5000);
        continue;
      }
      try {
        await crawl(item);
      } catch (error) {
        console.error('[VEYRO Crawler]', item.url, error.message);
        await store.retry(item.url, item.depth, Math.min(3600, 60 * (2 ** Math.min(item.attempts || 0, 6))));
      }
    } catch (error) {
      console.error('[VEYRO Crawler] erreur de boucle :', error);
      await sleep(5000);
    }
  }
}

if (require.main === module) main().catch((error) => {
  console.error(error);
  process.exit(1);
});

module.exports = { crawl };
