const { app, BrowserWindow, Menu, session, ipcMain } = require('electron');
const path = require('path');

let win;
let accountToken = '';
const send = (command, value) => win?.webContents.send('command', command, value);
const isWeb = (url) => /^https?:\\/\\//i.test(url);

function apiBaseUrl() {
  const configured = String(process.env.VEYRO_API_URL || 'http://127.0.0.1:8080').trim();
  const url = new URL(configured);
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) {
    throw new Error('L’API VEYRO doit utiliser HTTPS (HTTP est autorisé uniquement en local).');
  }
  if (url.username || url.password) throw new Error('L’adresse de l’API VEYRO ne doit pas contenir d’identifiants.');
  return url.origin;
}

async function apiRequest(route, options = {}) {
  const base = apiBaseUrl();
  const headers = { Accept: 'application/json', ...(options.headers || {}) };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (accountToken) headers.Authorization = 'Bearer ' + accountToken;
  const response = await fetch(base + route, {
    method: options.method || 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: AbortSignal.timeout(12000)
  });
  let data = {};
  try { data = await response.json(); } catch {}
  if (!response.ok) throw new Error(data.error || 'Le serveur VEYRO a répondu avec une erreur (' + response.status + ').');
  return data;
}

function registerApiHandlers() {
  ipcMain.handle('veyro:health', async () => apiRequest('/health'));
  ipcMain.handle('veyro:search', async (_event, query, page = 1) => {
    const q = String(query || '').trim().slice(0, 200);
    if (!q) return { results: [] };
    return apiRequest('/search?q=' + encodeURIComponent(q) + '&page=' + Math.max(1, Math.min(Number(page) || 1, 50)));
  });
  ipcMain.handle('veyro:account:register', async (_event, details) => {
    const result = await apiRequest('/account/register', { method: 'POST', body: {
      email: String(details?.email || '').trim(),
      username: String(details?.username || '').trim(),
      password: String(details?.password || '')
    }});
    return result;
  });
  ipcMain.handle('veyro:account:login', async (_event, details) => {
    const result = await apiRequest('/account/login', { method: 'POST', body: {
      email: String(details?.email || '').trim(),
      password: String(details?.password || '')
    }});
    accountToken = result.token || '';
    return { user: result.user };
  });
  ipcMain.handle('veyro:account:me', async () => apiRequest('/account/me'));
  ipcMain.handle('veyro:account:logout', async () => {
    try { await apiRequest('/account/logout', { method: 'POST' }); }
    finally { accountToken = ''; }
    return { ok: true };
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: 1200, height: 800, minWidth: 720, minHeight: 500,
    title: 'VEYRO Gold', backgroundColor: '#ffffff',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, webviewTag: true
    }
  });
  win.loadFile(path.join(__dirname, '../renderer/index.html'));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  // Les sites visités n'ont jamais accès au système
  win.webContents.on('will-attach-webview', (e, prefs, params) => {
    delete prefs.preload;
    Object.assign(prefs, { nodeIntegration: false, contextIsolation: true, sandbox: true });
    if (!isWeb(params.src)) e.preventDefault();
  });
  win.on('closed', () => { win = null; });
}

app.on('web-contents-created', (_e, contents) => {
  if (contents.getType() !== 'webview') return;
  contents.setWindowOpenHandler(({ url }) => {
    if (isWeb(url)) send('open', url);
    return { action: 'deny' };
  });
  contents.on('will-navigate', (e, url) => { if (!isWeb(url)) e.preventDefault(); });
});

const item = (label, accelerator, command) => ({ label, accelerator, click: () => send(command) });

app.whenReady().then(() => {
  registerApiHandlers();
  // Caméra, micro, position, etc. : refusés tant qu'il n'y a pas d'écran d'autorisation
  session.fromPartition('persist:veyro').setPermissionRequestHandler((_w, _p, done) => done(false));
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    { label: 'Onglets', submenu: [
      item('Nouvel onglet', 'CmdOrCtrl+T', 'new'),
      item('Fermer l’onglet', 'CmdOrCtrl+W', 'close'),
      item('Barre d’adresse', 'CmdOrCtrl+L', 'address'),
      item('Actualiser', 'CmdOrCtrl+R', 'reload')
    ] },
    { role: 'editMenu' }
  ]));
  createWindow();
  app.on('activate', () => { if (!win) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
