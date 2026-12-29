const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getBackupPath: () => ipcRenderer.invoke('get-backup-path'),
  saveBackup: (data) => ipcRenderer.invoke('save-backup', data),
  saveCompanyData: (data) => ipcRenderer.invoke('save-company-data', data),
  getCompanyData: () => ipcRenderer.invoke('get-company-data'),
  readAutoBackup: () => ipcRenderer.invoke('read-auto-backup'),
  selectAndReadBackup: () => ipcRenderer.invoke('select-and-read-backup'),
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  checkForUpdates: (options) => ipcRenderer.invoke('check-for-updates', options),
  startDownloadUpdate: (updateInfo) => ipcRenderer.invoke('start-download-update', updateInfo),
  sendEmail: (data) => ipcRenderer.invoke('send-email', data),
  minimize: () => ipcRenderer.invoke('minimize'),
  maximize: () => ipcRenderer.invoke('maximize'),
  isMaximized: () => ipcRenderer.invoke('is-maximized'),
  close: () => ipcRenderer.invoke('close'),
  flashFrame: (flag) => ipcRenderer.invoke('flash-frame', flag),
  showWindow: () => ipcRenderer.invoke('show-window'),
  onAppWillClose: (callback) => {
    const subscription = () => callback();
    ipcRenderer.on('app-will-close', subscription);
    return () => {
      ipcRenderer.removeListener('app-will-close', subscription);
    };
  },
  confirmClose: () => ipcRenderer.invoke('confirm-close'),
  onUpdateStatus: (callback) => {
    const subscription = (event, value) => callback(value);
    ipcRenderer.on('update-status', subscription);
    return () => {
      ipcRenderer.removeListener('update-status', subscription);
    };
  }
});

window.addEventListener('DOMContentLoaded', () => {
  console.log('Moto-Kartoteka desktop shell successfully loaded with local backup API.');
});
