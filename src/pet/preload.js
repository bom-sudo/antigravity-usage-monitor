
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('hunter', {
  command: (name, payload) => ipcRenderer.invoke('hunter:command', name, payload),
  pointer: (name, payload) => ipcRenderer.send('hunter:pointer', name, payload),
  update: callback => ipcRenderer.on('hunter:update', (_, data) => callback(data)),
  chatOpen: callback => ipcRenderer.on('hunter:chat-open', (_, data) => callback(data)),
});

