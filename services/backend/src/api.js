const express = require('express');
const path = require('node:path');
const account = require('./account');
const store = require('./index-store');
const { normalize, validatePublicHost } = require('./safe');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '8kb' }));
app.use(express.static(path.join(__dirname, '../public'), { extensions: ['html'] }));

const rate = new Map();
function limit(key, max = 30, windowMs = 60000) {
  const now = Date.now();
  const entry = rate.get(key);
  if (!entry || entry.until < now) {
    rate.set(key, { count: 1, until: now + windowMs });
    return true;
  }
  entry.count += 1;
  return entry.count <= max;
}
function tokenFrom(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : '';
}
async function currentUser(req, res, next) {
  try {
    req.user = await account.authenticate(tokenFrom(req));
    if (!req.user) return res.status(401).json({ error: 'Connexion requise.' });
    next();
  } catch (error) { next(error); }
}

app.get('/health', (_req, res) => res.json({ ok: true, service: 'veyro-backend' }));
app.get('/config', (_req, res) => res.json({ oramailUrl: process.env.ORAMAIL_URL || '' }));

app.post('/account/register', async (req, res, next) => {
  try {
    if (!limit(req.ip + ':register', 5)) return res.status(429).json({ error: 'Trop de tentatives. Réessayez plus tard.' });
    const result = await account.register(req.body || {});
    res.status(201).json(result);
  } catch (error) { next(error); }
});
app.post('/account/login', async (req, res, next) => {
  try {
    if (!limit(req.ip + ':login', 10)) return res.status(429).json({ error: 'Trop de tentatives. Réessayez plus tard.' });
    res.json(await account.login(req.body?.email, req.body?.password));
  } catch (error) { next(error); }
});
app.post('/account/logout', async (req, res, next) => {
  try { await account.logout(tokenFrom(req)); res.json({ ok: true }); } catch (error) { next(error); }
});
app.get('/account/me', currentUser, (req, res) => res.json({ user: req.user }));
app.post('/account/password', currentUser, async (req, res, next) => {
  try { res.json(await account.changePassword(req.user.id, req.body?.currentPassword, req.body?.newPassword)); } catch (error) { next(error); }
});
app.post('/account/recover', async (req, res, next) => {
  try { res.json(await account.recover(req.body?.email, req.body?.recoveryCode, req.body?.newPassword)); } catch (error) { next(error); }
});

app.get('/search', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 200);
    if (!q) return res.json({ results: [] });
    if (!limit(req.ip + ':search', 60)) return res.status(429).json({ error: 'Trop de recherches. Réessayez plus tard.' });
    const page = Math.min(Math.max(Number.parseInt(req.query.page, 10) || 1, 1), 50);
    res.json({ results: await store.search(q, page) });
  } catch (error) { next(error); }
});
app.post('/submit', async (req, res, next) => {
  try {
    if (!limit(req.ip + ':submit', 10)) return res.status(429).json({ error: 'Trop de soumissions. Réessayez plus tard.' });
    const url = normalize(req.body?.url);
    if (!url) return res.status(400).json({ error: 'Adresse web invalide.' });
    await validatePublicHost(url);
    await store.enqueue(url, 0, true);
    res.status(202).json({ ok: true });
  } catch (error) { next(error); }
});

app.use((error, _req, res, _next) => {
  let status = Number(error.status) || 0;
  if (!status && error.code === '23505') status = 409;
  if (!status && /invalide|incorrect|doit contenir|trop court|refusée|refusés|obligatoire|Protocole/.test(error.message || '')) status = 400;
  if (!status) status = 500;
  if (status >= 500) console.error('[VEYRO API]', error.message);
  const message = status >= 500 ? 'Erreur interne du serveur.' :
    status === 409 ? 'Cette adresse e-mail est déjà utilisée.' : error.message;
  res.status(status).json({ error: message });
});

const port = Number(process.env.PORT || 8080);
if (require.main === module) app.listen(port, '0.0.0.0', () => console.log('[VEYRO API] écoute sur', port));
module.exports = app;
