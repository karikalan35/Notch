const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('cfg', {
  get: () => ipcRenderer.invoke('settings-get'),
  set: p => ipcRenderer.invoke('settings-set', p),
  reset: () => ipcRenderer.invoke('settings-reset'),
  onChange: cb => ipcRenderer.on('settings', (_, v) => cb(v)),
  display: () => ipcRenderer.invoke('display-info'),
  appInfo: () => ipcRenderer.invoke('app-info'),
  exportJson: () => ipcRenderer.invoke('settings-export'),
  importJson: () => ipcRenderer.invoke('settings-import'),
  test: kind => ipcRenderer.send('test', kind),
  aiKeyStatus: () => ipcRenderer.invoke('ai-key-status'),
  aiKeySet: k => ipcRenderer.invoke('ai-key-set', k),
  aiKeyClear: () => ipcRenderer.invoke('ai-key-clear'),
  aiTest: () => ipcRenderer.invoke('ai-test'),
  aiModels: () => ipcRenderer.invoke('ai-models'),
  onAiChanged: cb => ipcRenderer.on('ai-changed', () => cb()),
  aiDefaults: () => ipcRenderer.invoke('ai-defaults'),
  onGoto: cb => ipcRenderer.on('goto', (_, v) => cb(v)),
  onWallpaper: cb => ipcRenderer.on('wallpaper', (_, v) => cb(v))
});
