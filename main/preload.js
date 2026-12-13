const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('veyro', {
  onCommand: (fn) => ipcRenderer.on('command', (_e, command, value) => fn(command, value))
});
