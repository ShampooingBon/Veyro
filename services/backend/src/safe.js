const dns = require('node:dns').promises;
const http = require('node:http');
const https = require('node:https');
const net = require('node:net');

function isPrivate(address) {
  const family = net.isIP(address);
  if (family === 4) {
    const [a,b,c] = address.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0 && c === 0) ||
      (a === 192 && b === 0 && c === 2) ||
      (a === 198 && (b === 18 || b === 19 || b === 51)) ||
      (a === 203 && b === 0 && c === 113);
  }
  if (family === 6) {
    const value = address.toLowerCase().split('%')[0];
    if (value === '::' || value === '::1' || value.startsWith('::ffff:')) return true;
    // Only globally routable unicast space is accepted. This excludes ULA,
    // link-local, multicast, documentation and transition ranges.
    if (!value.startsWith('2') && !value.startsWith('3')) return true;
    if (value.startsWith('2001:db8:') || value.startsWith('2001:0:') ||
        value.startsWith('2001:10:') || value.startsWith('2001:20:') ||
        value.startsWith('2002:')) return true;
    return false;
  }
  return true;
}

async function resolvePublicHost(url) {
  const parsed = new URL(url);
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Protocole refusé.');
  if (parsed.username || parsed.password) throw new Error('Identifiants dans l’URL refusés.');
  if (parsed.port && !['80', '443'].includes(parsed.port)) throw new Error('Port non autorisé.');
  const host = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) throw new Error('Adresse privée refusée.');
  if (net.isIP(host)) {
    if (isPrivate(host)) throw new Error('Adresse privée refusée.');
    return { address: host, family: net.isIP(host) };
  }
  const records = await dns.lookup(host, { all: true, verbatim: true });
  if (!records.length || records.some((record) => isPrivate(record.address))) {
    throw new Error('Adresse privée refusée.');
  }
  return records[0];
}

async function validatePublicHost(url) {
  await resolvePublicHost(url);
  return true;
}

async function safeGet(input, accept = /text\/html/i, timeout = 12000) {
  const url = new URL(input);
  const resolved = await resolvePublicHost(url.href);
  const client = url.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    const req = client.get(url, {
      timeout,
      // Pin the already-validated DNS result to prevent DNS-rebinding SSRF.
      lookup: (_hostname, options, callback) => {
        if (options && options.all) callback(null, [resolved]);
        else callback(null, resolved.address, resolved.family);
      },
      headers: { 'User-Agent': process.env.CRAWLER_USER_AGENT || 'VEYROBot/1.0 (+https://veyro.example/bot)' }
    }, (res) => {
      const status = res.statusCode || 0;
      const headers = res.headers;
      if (status >= 300 && status < 400) {
        res.resume();
        return resolve({ status, headers, body: '' });
      }
      const type = headers['content-type'] || '';
      if (status !== 200 || !accept.test(type)) {
        res.resume();
        return resolve({ status, headers, body: '' });
      }
      let body = '';
      let bytes = 0;
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        bytes += Buffer.byteLength(chunk);
        if (bytes > 2_000_000) req.destroy(new Error('Réponse trop volumineuse.'));
        else body += chunk;
      });
      res.on('end', () => resolve({ status, headers, body }));
    });
    req.on('timeout', () => req.destroy(new Error('Délai dépassé.')));
    req.on('error', reject);
  });
}

function normalize(input, base) {
  try {
    const url = new URL(input, base);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    url.hash = '';
    if (url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

module.exports = { safeGet, normalize, validatePublicHost, isPrivate, resolvePublicHost };
