const dns = require('node:dns').promises;
const http = require('node:http');
const https = require('node:https');
const net = require('node:net');

function isPrivate(address) {
  const family = net.isIP(address);
  if (family === 4) {
    const p = address.split('.').map(Number);
    return p[0] === 0 || p[0] === 10 || p[0] === 127 ||
      (p[0] === 169 && p[1] === 254) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
      (p[0] === 192 && p[1] === 168) || (p[0] >= 224);
  }
  if (family === 6) {
    const v = address.toLowerCase();
    return v === '::' || v === '::1' || v.startsWith('fc') || v.startsWith('fd') ||
      v.startsWith('fe8') || v.startsWith('fe9') || v.startsWith('fea') ||
      v.startsWith('feb') || v.startsWith('::ffff:');
  }
  return true;
}

async function validatePublicHost(url) {
  const parsed = new URL(url);
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Protocole refusé.');
  if (parsed.username || parsed.password) throw new Error('Identifiants dans l’URL refusés.');
  if (parsed.port && !['80', '443'].includes(parsed.port)) throw new Error('Port non autorisé.');
  const host = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) throw new Error('Adresse privée refusée.');
  if (net.isIP(host)) {
    if (isPrivate(host)) throw new Error('Adresse privée refusée.');
    return;
  }
  const records = await dns.lookup(host, { all: true, verbatim: true });
  if (!records.length || records.some((record) => isPrivate(record.address))) {
    throw new Error('Adresse privée refusée.');
  }
}

function safeGet(input, accept = /text\/html/i, timeout = 12000) {
  return new Promise(async (resolve, reject) => {
    try {
      const url = new URL(input);
      await validatePublicHost(url.href);
      const client = url.protocol === 'https:' ? https : http;
      const req = client.get(url, { timeout, headers: { 'User-Agent': 'VEYROBot/1.0 (+https://veyro.example/bot)' } }, (res) => {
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
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
          if (Buffer.byteLength(body) > 2_000_000) req.destroy(new Error('Réponse trop volumineuse.'));
        });
        res.on('end', () => resolve({ status, headers, body }));
      });
      req.on('timeout', () => req.destroy(new Error('Délai dépassé.')));
      req.on('error', reject);
    } catch (error) {
      reject(error);
    }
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

module.exports = { safeGet, normalize, validatePublicHost, isPrivate };
