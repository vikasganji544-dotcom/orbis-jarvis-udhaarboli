const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('jarvisWindow', {
  setMode: (mode) => ipcRenderer.invoke('jarvis:set-mode', mode),
  setLocked: (locked) => ipcRenderer.invoke('jarvis:set-locked', locked),
  dragMove: (dx, dy) => ipcRenderer.send('window:drag-move', { dx, dy }),
  minimize: () => ipcRenderer.invoke('jarvis:minimize'),
  close: () => ipcRenderer.invoke('jarvis:close'),
  getState: () => ipcRenderer.invoke('jarvis:get-state'),
  onGlobalHotkey: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('jarvis:toggle-listen', handler);
    return () => {
      ipcRenderer.removeListener('jarvis:toggle-listen', handler);
    };
  },
  processAudioWithGemini: (payload) => ipcRenderer.invoke('gemini:process-audio', payload),
  speakNeural: (payload) => ipcRenderer.invoke('tts:speak', payload),
});
