const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('veyro', {
  onCommand: (fn) => ipcRenderer.on('command', (_e, command, value) => fn(command, value)),
  health: () => ipcRenderer.invoke('veyro:health'),
  search: (query, page) => ipcRenderer.invoke('veyro:search', query, page),
  account: {
    register: (details) => ipcRenderer.invoke('veyro:account:register', details),
    login: (details) => ipcRenderer.invoke('veyro:account:login', details),
    me: () => ipcRenderer.invoke('veyro:account:me'),
    logout: () => ipcRenderer.invoke('veyro:account:logout')
  }
});
