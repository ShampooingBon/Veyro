const { app, BrowserWindow, Menu, session } = require('electron');
const path = require('path');

let win;
const send = (command, value) => win?.webContents.send('command', command, value);
const isWeb = (url) => /^https?:\/\//i.test(url);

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
