const { app, BrowserWindow, ipcMain, dialog, shell, net, screen } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

let mainWindow;
let isQuitting = false;
let activeUpdateCheckPromise = null;

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      if (!mainWindow.isVisible()) mainWindow.show();
      mainWindow.focus();
    }
  });
}

function getValidatedWindowBounds(savedState) {
  const defaultWidth = 1280;
  const defaultHeight = 800;
  let width = Number(savedState?.width) >= 600 ? Number(savedState.width) : defaultWidth;
  let height = Number(savedState?.height) >= 450 ? Number(savedState.height) : defaultHeight;
  let x = typeof savedState?.x === 'number' && Number.isFinite(savedState.x) ? savedState.x : undefined;
  let y = typeof savedState?.y === 'number' && Number.isFinite(savedState.y) ? savedState.y : undefined;

  if (x !== undefined && y !== undefined) {
    try {
      const displays = screen.getAllDisplays();
      const isVisibleOnAnyDisplay = displays.some((display) => {
        const area = display.workArea;
        return (
          x < area.x + area.width - 100 &&
          x + width > area.x + 100 &&
          y < area.y + area.height - 80 &&
          y + height > area.y + 80
        );
      });
      if (!isVisibleOnAnyDisplay || x <= -10000 || y <= -10000) {
        x = undefined;
        y = undefined;
      }
    } catch {
      x = undefined;
      y = undefined;
    }
  }

  return { x, y, width, height };
}

function createWindow() {
  let windowState = { width: 1280, height: 800, isMaximized: true };
  const stateFilePath = path.join(app.getPath('userData'), 'window-state.json');
  
  try {
    if (fs.existsSync(stateFilePath)) {
      windowState = JSON.parse(fs.readFileSync(stateFilePath, 'utf8'));
    }
  } catch (err) {
    console.error('Error loading window state:', err);
  }

  const { x, y, width, height } = getValidatedWindowBounds(windowState);
  const isMaximized = windowState.isMaximized !== false;

  const iconPath = path.join(__dirname, process.platform === 'win32' ? 'dist/icon.ico' : 'dist/icon.png');

  const win = new BrowserWindow({
    width,
    height,
    x,
    y,
    minWidth: 900,
    minHeight: 600,
    title: "Moto-Kartoteka",
    backgroundColor: '#020617',
    frame: false,
    show: false,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs')
    }
  });

  mainWindow = win;

  let windowShown = false;
  const revealWindow = () => {
    if (windowShown || win.isDestroyed()) return;
    windowShown = true;
    win.show();
    if (isMaximized) {
      win.maximize();
    }
    win.focus();
  };

  win.once('ready-to-show', revealWindow);
  const fallbackShowTimer = setTimeout(revealWindow, 3000);
  win.once('closed', () => clearTimeout(fallbackShowTimer));

  win.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
    console.error('Błąd ładowania interfejsu aplikacji:', errorCode, errorDescription, validatedURL);
    revealWindow();
    if (errorCode !== -3) {
      dialog.showErrorBox(
        'Błąd uruchamiania Moto-Kartoteka',
        `Nie udało się załadować interfejsu programu (${errorDescription}).\nSpróbuj ponownie zainstalować aplikację najnowszym instalatorem.`
      );
    }
  });

  const saveState = () => {
    try {
      if (win.isDestroyed() || win.isMinimized()) return;
      const currentIsMaximized = win.isMaximized();
      let bounds = {};
      if (!currentIsMaximized) {
        const b = win.getBounds();
        if (b.x <= -10000 || b.y <= -10000 || b.width < 400 || b.height < 300) return;
        bounds = b;
      } else {
        bounds = {
          width: windowState.width || 1280,
          height: windowState.height || 800,
          x: windowState.x,
          y: windowState.y
        };
      }
      const newState = {
        ...bounds,
        isMaximized: currentIsMaximized
      };
      if (JSON.stringify(windowState) !== JSON.stringify(newState)) {
        windowState = newState;
        fs.writeFileSync(stateFilePath, JSON.stringify(windowState, null, 2), 'utf8');
      }
    } catch (err) {
      console.error('Error saving window state:', err);
    }
  };

  win.on('resize', saveState);
  win.on('move', saveState);
  let closeRequested = false;
  win.on('close', (e) => {
    saveState();
    if (!isQuitting) {
      if (closeRequested) {
        console.log('[ELECTRON MAIN] Second close request received. Force quitting immediately...');
        isQuitting = true;
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.destroy();
        }
        app.quit();
        return;
      }
      closeRequested = true;
      e.preventDefault();
      console.log('[ELECTRON MAIN] Window close requested. Triggering renderer on-close digest and backup...');
      try {
        win.webContents.send('app-will-close');
      } catch (err) {
        console.error('[ELECTRON MAIN] Error sending app-will-close signal:', err);
      }
      // Safety timer: force quit after 12 seconds if renderer hangs or doesn't confirm
      setTimeout(() => {
        if (!isQuitting) {
          console.log('[ELECTRON MAIN] Safety timeout reached (12s). Force quitting app...');
          isQuitting = true;
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.destroy();
          }
          app.quit();
        }
      }, 12000);
    }
  });

  // Load the compiled index.html file from the dist directory
  win.loadFile(path.join(__dirname, 'dist/index.html'));

  // Remove the default browser menu bar for a clean, professional application look
  win.setMenu(null);
}

// IPC Handlers for window controls (minimize, maximize, close)
ipcMain.handle('minimize', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
  if (win && !win.isDestroyed()) {
    win.minimize();
  }
});

ipcMain.handle('maximize', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
  if (win && !win.isDestroyed()) {
    if (win.isMaximized()) {
      win.unmaximize();
    } else {
      win.maximize();
    }
  }
});

ipcMain.handle('is-maximized', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
  return win && !win.isDestroyed() ? win.isMaximized() : true;
});

ipcMain.handle('close', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
  if (win && !win.isDestroyed()) {
    win.close();
  }
});

ipcMain.handle('flash-frame', (event, flag) => {
  const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
  if (win && !win.isDestroyed()) {
    win.flashFrame(flag !== false);
  }
});

ipcMain.handle('show-window', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
  if (win && !win.isDestroyed()) {
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  }
});

// IPC Handlers for direct filesystem backup support
ipcMain.handle('confirm-close', () => {
  console.log('[ELECTRON MAIN] confirm-close called by renderer. Quitting application...');
  isQuitting = true;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.destroy();
  }
  app.quit();
});

ipcMain.handle('get-backup-path', () => {
  try {
    return path.join(app.getPath('documents'), 'Moto-kartoteka_backup');
  } catch (err) {
    console.error('Error getting backup path:', err);
    return '';
  }
});

ipcMain.handle('save-backup', async (event, data) => {
  try {
    const backupDir = path.join(app.getPath('documents'), 'Moto-kartoteka_backup');
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }
    
    // Zapisujemy najnowszy zapis (zawsze nadpisując ten sam plik)
    const filePath = path.join(backupDir, 'moto_kartoteka_autobackup.json');
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    
    // Zapamiętujemy również w bezpiecznym katalogu danych aplikacji dane firmy oraz logo
    try {
      const userDataDir = app.getPath('userData');
      if (data?.setupData) {
        fs.writeFileSync(path.join(userDataDir, 'company_data.json'), JSON.stringify(data.setupData, null, 2), 'utf-8');
      }
      if (data?.setupData?.customLogo) {
        fs.writeFileSync(path.join(userDataDir, 'company_logo.b64'), data.setupData.customLogo, 'utf-8');
      }
    } catch (e) {
      console.warn('Nie udało się zapisać danych firmy w userData:', e);
    }
    
    return { success: true, path: filePath };
  } catch (error) {
    console.error('Error saving backup to local filesystem:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('save-company-data', async (event, data) => {
  try {
    const userDataDir = app.getPath('userData');
    if (!fs.existsSync(userDataDir)) {
      fs.mkdirSync(userDataDir, { recursive: true });
    }
    const companyFilePath = path.join(userDataDir, 'company_data.json');
    fs.writeFileSync(companyFilePath, JSON.stringify(data, null, 2), 'utf-8');

    if (data?.customLogo) {
      const logoPath = path.join(userDataDir, 'company_logo.b64');
      fs.writeFileSync(logoPath, data.customLogo, 'utf-8');
    }
    return { success: true };
  } catch (err) {
    console.error('Error saving company data to disk:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('get-company-data', async () => {
  try {
    const userDataDir = app.getPath('userData');
    const companyFilePath = path.join(userDataDir, 'company_data.json');
    const logoPath = path.join(userDataDir, 'company_logo.b64');
    let resultData = null;

    if (fs.existsSync(companyFilePath)) {
      const content = fs.readFileSync(companyFilePath, 'utf-8');
      resultData = JSON.parse(content);
    }

    let logo = null;
    if (fs.existsSync(logoPath)) {
      logo = fs.readFileSync(logoPath, 'utf-8');
    }

    // Fallback: sprawdzanie automatycznej kopii z Dokumentów
    if (!resultData) {
      const backupFilePath = path.join(app.getPath('documents'), 'Moto-kartoteka_backup', 'moto_kartoteka_autobackup.json');
      if (fs.existsSync(backupFilePath)) {
        const backupContent = fs.readFileSync(backupFilePath, 'utf-8');
        const backupObj = JSON.parse(backupContent);
        if (backupObj?.setupData) {
          resultData = backupObj.setupData;
        }
      }
    }

    if (logo) {
      if (!resultData) {
        resultData = { customLogo: logo, isCompleted: true };
      } else {
        resultData.customLogo = logo;
      }
    }

    return { success: true, data: resultData, logo };
  } catch (err) {
    console.error('Error reading company data from disk:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('read-auto-backup', async () => {
  try {
    const backupFilePath = path.join(app.getPath('documents'), 'Moto-kartoteka_backup', 'moto_kartoteka_autobackup.json');
    if (fs.existsSync(backupFilePath)) {
      const content = fs.readFileSync(backupFilePath, 'utf-8');
      const parsed = JSON.parse(content);
      return { success: true, data: parsed };
    }
    return { success: false, error: 'Auto backup file does not exist' };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('select-and-read-backup', async () => {
  try {
    const backupDir = path.join(app.getPath('documents'), 'Moto-kartoteka_backup');
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }
    
    const result = await dialog.showOpenDialog({
      title: 'Wybierz plik kopii zapasowej (.json)',
      defaultPath: backupDir,
      filters: [
        { name: 'Archiwum kopii zapasowej Moto-Kartoteka', extensions: ['json'] }
      ],
      properties: ['openFile']
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true, success: false };
    }

    const filePath = result.filePaths[0];
    const content = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(content);
    return { success: true, data: parsed, path: filePath };
  } catch (error) {
    console.error('Error selecting or reading backup file:', error);
    return { success: false, error: error.message };
  }
});

// IPC Handler for reliable background email delivery in Electron desktop EXE environment
ipcMain.handle('send-email', async (event, payload) => {
  const { subject, body, clientFields, smtpConfig, toEmail } = payload || {};
  const targetEmail = (toEmail || smtpConfig?.toEmail || "kadwaolsztyn@gmail.com").trim();

  // 1. Primary: Send via SMTP if credentials provided
  if (smtpConfig && smtpConfig.host && smtpConfig.auth && smtpConfig.auth.user && smtpConfig.auth.pass) {
    try {
      console.log(`[ELECTRON EMAIL] Sending via SMTP (${smtpConfig.host}:${smtpConfig.port || 587}) to ${targetEmail}...`);
      const portNum = parseInt(smtpConfig.port, 10) || 587;
      const isSecure = smtpConfig.secure !== undefined ? Boolean(smtpConfig.secure) : (portNum === 465);

      const nodemailer = require('nodemailer');
      const transporter = nodemailer.createTransport({
        host: smtpConfig.host.trim(),
        port: portNum,
        secure: isSecure,
        auth: {
          user: smtpConfig.auth.user.trim(),
          pass: smtpConfig.auth.pass,
        },
        tls: {
          rejectUnauthorized: false
        },
        connectionTimeout: 6000,
        greetingTimeout: 6000,
        socketTimeout: 6000
      });

      const bodyContent = body || (clientFields ? Object.entries(clientFields).map(([k, v]) => `${k}:\n${v}`).join('\n\n') : '');

      const mailOptions = {
        from: `"${smtpConfig.senderName || 'MOTO-KARTOTEKA'}" <${smtpConfig.auth.user.trim()}>`,
        to: targetEmail,
        subject: subject,
        text: bodyContent,
      };

      const info = await transporter.sendMail(mailOptions);
      console.log("[ELECTRON EMAIL] Sent via SMTP successfully:", info.messageId);
      return { 
        success: true, 
        messageId: info.messageId, 
        provider: 'smtp',
        message: `Wiadomość e-mail została pomyślnie wysłana przez Twój serwer SMTP (${smtpConfig.host})!`
      };
    } catch (smtpErr) {
      console.warn("[ELECTRON EMAIL] SMTP error:", smtpErr.message || smtpErr);
      return { 
        success: false, 
        error: `Błąd serwera SMTP (${smtpConfig.host}): ${smtpErr.message || 'Niepoprawne dane logowania lub port'}.` 
      };
    }
  }

  // 2. Direct FormSubmit via Node.js net.fetch / fetch
  console.log(`[ELECTRON EMAIL] Sending via FormSubmit to ${targetEmail}...`);
  try {
    const fsPayload = {
      _subject: subject,
      _captcha: "false",
      _template: "table"
    };

    if (clientFields && typeof clientFields === 'object' && Object.keys(clientFields).length > 0) {
      Object.assign(fsPayload, clientFields);
    } else {
      fsPayload.message = body;
    }

    const fetchEngine = net.fetch || fetch;
    const fsResponse = await fetchEngine(`https://formsubmit.co/ajax/${encodeURIComponent(targetEmail)}`, {
      method: "POST",
      headers: { 
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Origin': 'https://moto-kartoteka.app',
        'Referer': 'https://moto-kartoteka.app/'
      },
      body: JSON.stringify(fsPayload)
    });

    const fsText = await fsResponse.text();
    let fsData = null;
    try { fsData = JSON.parse(fsText); } catch (e) { fsData = { raw: fsText }; }

    const responseMsg = String(fsData?.message || fsData?.error || fsText || '');

    if (responseMsg.toLowerCase().includes('activate') || responseMsg.toLowerCase().includes('activation') || responseMsg.toLowerCase().includes('actived')) {
      return {
        success: true,
        provider: 'formsubmit_activation_needed',
        message: `FormSubmit wysłał jednorazowy e-mail aktywacyjny na adres ${targetEmail}. Sprawdź swoją skrzynkę odbiorczą (oraz SPAM) i kliknij 'Activate Form'. Po kliknięciu e-maile będą przychodzić automatycznie.`
      };
    }

    if (fsResponse.ok && (fsData?.success === "true" || fsData?.success === true || responseMsg.toLowerCase().includes('successful'))) {
      return { 
        success: true, 
        provider: 'formsubmit', 
        message: fsData?.message || `E-mail został pomyślnie wysłany na adres ${targetEmail}!`,
        details: fsData 
      };
    }
  } catch (fsErr) {
    console.warn("[ELECTRON EMAIL] FormSubmit API error:", fsErr.message);
  }

  // 3. Fallback Web3Forms
  console.log(`[ELECTRON EMAIL] Fallback sending via Web3Forms...`);
  try {
    const fetchEngine = net.fetch || fetch;
    const bodyContent = body || (clientFields ? Object.entries(clientFields).map(([k, v]) => `${k}:\n${v}`).join('\n\n') : '');
    const w3fResponse = await fetchEngine('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        access_key: "43a9926d-4767-4d92-bb50-5147be88f217",
        email: targetEmail,
        subject: subject,
        message: bodyContent,
        from_name: "Moto-Kartoteka Terminarz"
      })
    });

    const w3fData = await w3fResponse.json();
    if (w3fResponse.ok && w3fData.success) {
      return {
        success: true,
        provider: 'web3forms',
        message: `E-mail został pomyślnie dostarczony na adres ${targetEmail}!`
      };
    }
  } catch (w3fErr) {
    console.warn("[ELECTRON EMAIL] Web3Forms API error:", w3fErr.message);
  }

  return { 
    success: false, 
    error: `Nie udało się automatycznie wysłać e-maila na adres ${targetEmail}. Zalecamy skonfigurowanie własnego serwera SMTP w ustawieniach powiadomień.` 
  };
});

app.whenReady().then(() => {
  if (!gotTheLock) return;
  // Set correct app version programmatically so autoUpdater can use it properly
  try {
    const appVer = app.getVersion();
    if (!appVer || appVer === '0.0.0') {
      const pkgPath = path.join(app.getAppPath(), 'package.json');
      if (fs.existsSync(pkgPath)) {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
        if (pkg && pkg.version && pkg.version !== '0.0.0') {
          app.setVersion(pkg.version);
          console.log(`Programmatically configured Electron app version to match package.json: ${pkg.version}`);
        } else {
          app.setVersion('26.12.26A');
        }
      } else {
        app.setVersion('26.12.26A');
      }
    }
  } catch (err) {
    console.error('Error during programmatically setting app version:', err);
    try { app.setVersion('26.12.26A'); } catch (e) {}
  }

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

function cleanVersionString(v) {
  if (!v) return '';
  const match = String(v).match(/\d+(?:\.\d+)*[a-zA-Z]*/);
  if (!match) return '';
  const numPart = match[0].match(/^\d+(?:\.\d+)*/)?.[0] || '';
  const suffixPart = match[0].slice(numPart.length).toUpperCase();
  return `${numPart}${suffixPart}`;
}

function getCurrentAppVersion() {
  try {
    const pkgPath = path.join(__dirname, 'package.json');
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      if (pkg && pkg.version) {
        const cleaned = cleanVersionString(pkg.version);
        if (cleaned && cleaned !== '0.0.0') return cleaned;
      }
    }
  } catch (e) {}
  try {
    const appVer = app.getVersion();
    if (appVer) {
      const cleaned = cleanVersionString(appVer);
      if (cleaned && cleaned !== '0.0.0' && cleaned !== '1.0.0') return cleaned;
    }
  } catch (e) {}
  return '26.12.26A';
}

function parseVersionParts(v) {
  const cleaned = cleanVersionString(v);
  const numMatch = cleaned.match(/^\d+(?:\.\d+)*/);
  const nums = numMatch ? numMatch[0].split('.').map(p => parseInt(p, 10) || 0) : [];
  const suffix = numMatch ? cleaned.slice(numMatch[0].length) : '';
  return { nums, suffix };
}

function isVersionNewer(latest, current) {
  const cleanLatest = cleanVersionString(latest);
  const cleanCurrent = cleanVersionString(current);
  if (!cleanLatest || !cleanCurrent) return false;
  if (cleanLatest === cleanCurrent) return false;

  const latestParsed = parseVersionParts(cleanLatest);
  const currentParsed = parseVersionParts(cleanCurrent);

  const maxLength = Math.max(latestParsed.nums.length, currentParsed.nums.length);
  for (let i = 0; i < maxLength; i++) {
    const l = latestParsed.nums[i] || 0;
    const c = currentParsed.nums[i] || 0;
    if (l > c) return true;
    if (l < c) return false;
  }

  if (latestParsed.suffix === currentParsed.suffix) return false;
  if (!latestParsed.suffix && currentParsed.suffix) return false;
  if (latestParsed.suffix && !currentParsed.suffix) return true;
  if (latestParsed.suffix.length !== currentParsed.suffix.length) {
    return latestParsed.suffix.length > currentParsed.suffix.length;
  }
  return latestParsed.suffix > currentParsed.suffix;
}

function sendUpdateStatus(payload) {
  try {
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents && !mainWindow.webContents.isDestroyed()) {
      mainWindow.webContents.send('update-status', payload);
    }
  } catch (err) {
    console.warn('Nie udało się wysłać statusu aktualizacji do okna:', err.message);
  }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const fetchEngine = (net && typeof net.fetch === 'function') ? net.fetch : fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchEngine(url, {
      ...options,
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
}

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchExpandedAssets(repoOwner, repoName, tag) {
  const files = [];
  if (!tag) return files;
  try {
    const assetsUrl = `https://github.com/${repoOwner}/${repoName}/releases/expanded_assets/${encodeURIComponent(tag)}`;
    const res = await fetchWithTimeout(assetsUrl, {
      headers: { 'User-Agent': 'Moto-Kartoteka-Updater' }
    }, 8000);
    if (!res.ok) return files;
    const html = await res.text();
    const linkRegex = /href="([^"]*\/releases\/download\/[^"]+)"/gi;
    const seen = new Set();
    let m;
    while ((m = linkRegex.exec(html)) !== null) {
      const relHref = m[1];
      const fullUrl = relHref.startsWith('http') ? relHref : `https://github.com${relHref}`;
      if (seen.has(fullUrl)) continue;
      seen.add(fullUrl);
      const rawName = decodeURIComponent(relHref.split('/').pop() || '');
      if (!rawName || rawName.endsWith('.blockmap') || rawName.endsWith('.yml')) continue;
      files.push({
        name: rawName,
        size: 'Instalator',
        category: rawName.toLowerCase().endsWith('.exe') ? 'Aplikacja (EXE)' : 'Paczka',
        downloadUrl: fullUrl
      });
    }
  } catch (err) {
    console.warn('Nie udało się pobrać listy zasobów z expanded_assets:', err.message || err);
  }
  return files;
}

async function fetchAtomLatestEntry(repoOwner, repoName) {
  try {
    const atomUrl = `https://github.com/${repoOwner}/${repoName}/releases.atom?_t=${Date.now()}`;
    const res = await fetchWithTimeout(atomUrl, {
      headers: { 'User-Agent': 'Moto-Kartoteka-Updater' }
    }, 8000);
    if (!res.ok) return null;
    const xml = await res.text();
    const entryMatch = xml.match(/<entry>([\s\S]*?)<\/entry>/i);
    if (!entryMatch) return null;
    const entry = entryMatch[1];
    const linkMatch = entry.match(/href="([^"]*\/releases\/tag\/([^"]+))"/i);
    const titleMatch = entry.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const contentMatch = entry.match(/<content[^>]*>([\s\S]*?)<\/content>/i);
    const tag = linkMatch ? decodeURIComponent(linkMatch[2]).trim() : (titleMatch ? decodeXmlEntities(titleMatch[1]) : '');
    const rawNotes = contentMatch ? decodeXmlEntities(contentMatch[1]) : '';
    const changelog = rawNotes && rawNotes.toLowerCase() !== 'no content.'
      ? rawNotes.split(/\s*[•\n\r]+\s*/).map(s => s.trim()).filter(Boolean).slice(0, 10)
      : [];
    return {
      tag,
      version: cleanVersionString(tag || (titleMatch ? titleMatch[1] : '')),
      changelog,
      htmlUrl: linkMatch ? linkMatch[1] : `https://github.com/${repoOwner}/${repoName}/releases/tag/${encodeURIComponent(tag)}`
    };
  } catch (err) {
    console.warn('Nie udało się odczytać releases.atom:', err.message || err);
    return null;
  }
}

async function fetchLatestGitHubRelease(repoOwner, repoName) {
  // 1. Oficjalne API GitHub
  try {
    const apiUrl = `https://api.github.com/repos/${repoOwner}/${repoName}/releases/latest`;
    const res = await fetchWithTimeout(apiUrl, {
      headers: {
        'User-Agent': 'Moto-Kartoteka-Updater',
        'Accept': 'application/vnd.github.v3+json',
        'Cache-Control': 'no-cache'
      }
    }, 7000);

    if (res.ok) {
      const data = await res.json();
      const tag = data.tag_name ? String(data.tag_name).trim() : '';
      const latestVersion = cleanVersionString(tag || data.name || '');
      if (latestVersion) {
        const assets = Array.isArray(data.assets) ? data.assets : [];
        const filteredAssets = assets.filter(a => a && a.name && !a.name.endsWith('.blockmap') && !a.name.endsWith('.yml'));
        const files = filteredAssets.length > 0
          ? filteredAssets.map(asset => ({
              name: asset.name,
              size: `${(asset.size / 1024 / 1024).toFixed(2)} MB`,
              category: asset.name.toLowerCase().endsWith('.exe') ? 'Aplikacja (EXE)' : 'Paczka',
              downloadUrl: asset.browser_download_url
            }))
          : [{
              name: `Moto-Kartoteka-Setup-${latestVersion}.exe`,
              size: 'Instalator',
              category: 'Aplikacja (EXE)',
              downloadUrl: data.html_url
            }];

        const changelog = data.body
          ? String(data.body).split(/\r?\n/).map(line => line.replace(/^[-*]\s*/, '').trim()).filter(Boolean).slice(0, 10)
          : ['Nowa wersja oprogramowania jest dostępna.'];

        return {
          source: 'api',
          tag,
          latestVersion,
          changelog,
          files,
          htmlUrl: data.html_url
        };
      }
    } else {
      console.warn(`GitHub API zwróciło status ${res.status} — przełączanie na bezpieczne źródło zapasowe GitHub.`);
    }
  } catch (apiErr) {
    console.warn('Błąd zapytania do api.github.com — przełączanie na źródło zapasowe:', apiErr.message || apiErr);
  }

  // 2. Zapasowe sprawdzenie przez przekierowanie strony GitHub Releases (bez limitów API!)
  try {
    const latestPageUrl = `https://github.com/${repoOwner}/${repoName}/releases/latest`;
    const pageRes = await fetchWithTimeout(latestPageUrl, {
      headers: { 'User-Agent': 'Moto-Kartoteka-Updater' },
      redirect: 'follow'
    }, 8000);

    if (pageRes.ok) {
      const finalUrl = pageRes.url || '';
      const tagMatch = finalUrl.match(/\/releases\/tag\/([^/?#]+)/i);
      let tag = tagMatch ? decodeURIComponent(tagMatch[1]).trim() : '';
      if (!tag) {
        const html = await pageRes.text();
        const htmlTagMatch = html.match(/\/releases\/tag\/([^"/?#]+)/i);
        if (htmlTagMatch) tag = decodeURIComponent(htmlTagMatch[1]).trim();
      }

      if (tag) {
        const latestVersion = cleanVersionString(tag);
        if (latestVersion) {
          const [expandedFiles, atomEntry] = await Promise.all([
            fetchExpandedAssets(repoOwner, repoName, tag),
            fetchAtomLatestEntry(repoOwner, repoName)
          ]);

          const files = expandedFiles.length > 0
            ? expandedFiles
            : [{
                name: `Moto-Kartoteka-Setup-${latestVersion}.exe`,
                size: 'Instalator',
                category: 'Aplikacja (EXE)',
                downloadUrl: `https://github.com/${repoOwner}/${repoName}/releases/download/${encodeURIComponent(tag)}/Moto-Kartoteka-Setup-${latestVersion}.exe`
              }];

          const changelog = (atomEntry && atomEntry.changelog && atomEntry.changelog.length > 0)
            ? atomEntry.changelog
            : [`Wydano wersję ${latestVersion} (tag ${tag}).`];

          return {
            source: 'web',
            tag,
            latestVersion,
            changelog,
            files,
            htmlUrl: `https://github.com/${repoOwner}/${repoName}/releases/tag/${encodeURIComponent(tag)}`
          };
        }
      }
    }
  } catch (webErr) {
    console.warn('Błąd zapasowego sprawdzenia przez GitHub Releases WWW:', webErr.message || webErr);
  }

  // 3. Drugie zapasowe źródło: kanał releases.atom (bez limitów API!)
  const atomEntry = await fetchAtomLatestEntry(repoOwner, repoName);
  if (atomEntry && atomEntry.version) {
    const expandedFiles = atomEntry.tag
      ? await fetchExpandedAssets(repoOwner, repoName, atomEntry.tag)
      : [];
    const files = expandedFiles.length > 0
      ? expandedFiles
      : [{
          name: `Moto-Kartoteka-Setup-${atomEntry.version}.exe`,
          size: 'Instalator',
          category: 'Aplikacja (EXE)',
          downloadUrl: `https://github.com/${repoOwner}/${repoName}/releases/download/${encodeURIComponent(atomEntry.tag || `v${atomEntry.version}`)}/Moto-Kartoteka-Setup-${atomEntry.version}.exe`
        }];

    return {
      source: 'atom',
      tag: atomEntry.tag,
      latestVersion: atomEntry.version,
      changelog: atomEntry.changelog.length > 0 ? atomEntry.changelog : [`Wydano wersję ${atomEntry.version}.`],
      files,
      htmlUrl: atomEntry.htmlUrl
    };
  }

  throw new Error('Nie udało się połączyć z żadnym punktem końcowym GitHub Releases.');
}

async function runCheckForUpdates(silent = false) {
  if (activeUpdateCheckPromise) {
    return activeUpdateCheckPromise;
  }

  activeUpdateCheckPromise = (async () => {
    console.log(`Sprawdzanie aktualizacji (tryb cichy: ${silent})...`);

    const repoOwner = "kadwaolsztyn-afk";
    const repoName = ".github-workflows-release.yml";
    const currentVersion = getCurrentAppVersion();

    if (!silent) {
      sendUpdateStatus({
        step: 'checking',
        currentVersion,
        log: 'SYSTEM: Sprawdzanie dostępności aktualizacji w repozytorium GitHub...'
      });
    }

    try {
      const release = await fetchLatestGitHubRelease(repoOwner, repoName);
      const latestVersion = release.latestVersion || currentVersion;
      const isNewAvailable = isVersionNewer(latestVersion, currentVersion);

      console.log(`Porównanie wersji (${release.source}) - Bieżąca: ${currentVersion}, Najnowsza na GitHub: ${latestVersion} (Czy nowa dostępna: ${isNewAvailable})`);

      if (isNewAvailable) {
        sendUpdateStatus({
          step: 'ready',
          isNewAvailable: true,
          currentVersion,
          version: latestVersion,
          log: `NETWORK: Wykryto nową wersję ${latestVersion} na serwerze (Twoja obecna wersja: ${currentVersion}).`,
          changelog: release.changelog,
          files: release.files
        });

        return {
          success: true,
          currentVersion,
          latestVersion,
          isNewAvailable: true,
          changelog: release.changelog,
          files: release.files
        };
      } else {
        if (!silent) {
          sendUpdateStatus({
            step: 'success',
            isNewAvailable: false,
            currentVersion,
            version: latestVersion,
            changelog: release.changelog,
            files: release.files,
            log: `SYSTEM: Posiadasz najnowszą wersję oprogramowania (${currentVersion}). Aktualizacja nie jest wymagana.`
          });
        }

        return {
          success: true,
          currentVersion,
          latestVersion,
          isNewAvailable: false,
          changelog: release.changelog,
          files: release.files
        };
      }
    } catch (fetchErr) {
      console.error('Błąd pobierania informacji o wydaniu z GitHub:', fetchErr);
      if (!silent) {
        sendUpdateStatus({
          step: 'failed',
          currentVersion,
          log: `ERROR: Błąd połączenia z repozytorium GitHub: ${fetchErr.message || fetchErr}`
        });
      }
      return {
        success: false,
        currentVersion,
        error: fetchErr.message || String(fetchErr)
      };
    } finally {
      activeUpdateCheckPromise = null;
    }
  })();

  return activeUpdateCheckPromise;
}

// Funkcja pomocnicza do bezpośredniego pobierania i uruchamiania pliku instalacyjnego .exe
async function downloadAndInstallDirectly(downloadUrl, version, fileName) {
  try {
    const repoOwner = "kadwaolsztyn-afk";
    const repoName = ".github-workflows-release.yml";

    if (!downloadUrl) {
      try {
        const release = await fetchLatestGitHubRelease(repoOwner, repoName);
        const exeAsset = release.files && release.files.find(f => f.name && f.name.toLowerCase().endsWith('.exe'));
        if (exeAsset && exeAsset.downloadUrl) {
          downloadUrl = exeAsset.downloadUrl;
          fileName = exeAsset.name;
          if (!version) version = release.latestVersion;
        }
      } catch (e) {
        console.error('Błąd pobierania informacji o pliku .exe z GitHub:', e);
      }
    }

    if (!downloadUrl) {
      const ver = version || getCurrentAppVersion() || '26.12.26A';
      downloadUrl = `https://github.com/${repoOwner}/${repoName}/releases/download/v${ver}/Moto-Kartoteka-Setup-${ver}.exe`;
    }

    // Używamy unikalnej nazwy pliku z czasem Unix (Timestamp), aby uniknąć nakładania i blokowania plików w %TEMP% (EBUSY / EPERM)
    const cleanVer = (version || getCurrentAppVersion() || '26.12.26A').replace(/[^a-zA-Z0-9.-]/g, '_');
    const outputName = `Moto-Kartoteka_Setup_v${cleanVer}_${Date.now()}.exe`;
    const tempDir = app.getPath('temp');
    const targetPath = path.join(tempDir, outputName);

    // Czyszczenie poprzednich tymczasowych instalatorów w tle (ignorując ew. zablokowane stare pliki)
    try {
      const filesInTemp = fs.readdirSync(tempDir);
      for (const f of filesInTemp) {
        if (f.startsWith('Moto-Kartoteka_Setup_') && f.endsWith('.exe')) {
          try { fs.unlinkSync(path.join(tempDir, f)); } catch (e) {}
        }
      }
    } catch (e) {}

    console.log(`Pobieranie bezpośrednie z ${downloadUrl} do ${targetPath}`);

    sendUpdateStatus({
      step: 'downloading',
      progress: 0,
      speed: 'Łączenie...',
      log: `SYSTEM: Pobieranie instalatora nowej wersji z serwera (${fileName || outputName})...`
    });

    const fetchEngine = (net && typeof net.fetch === 'function') ? net.fetch : fetch;
    const response = await fetchEngine(downloadUrl, {
      headers: { 'User-Agent': 'Moto-Kartoteka-Updater' },
      redirect: 'follow'
    });

    if (!response.ok) {
      throw new Error(`Serwer pobierania zwrócił błąd HTTP: ${response.status} ${response.statusText}`);
    }

    const contentLength = parseInt(response.headers.get('content-length') || '0', 10);
    const reader = response.body.getReader();
    const fileStream = fs.createWriteStream(targetPath, { highWaterMark: 1024 * 1024 });

    let downloadedBytes = 0;
    let startTime = Date.now();
    let lastReportTime = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      downloadedBytes += value.length;
      const canWrite = fileStream.write(value);
      if (!canWrite) {
        await new Promise(resolve => fileStream.once('drain', resolve));
      }

      const now = Date.now();
      if (now - lastReportTime > 150) {
        lastReportTime = now;
        const progress = contentLength > 0 ? (downloadedBytes / contentLength) * 100 : 50;
        const elapsedSeconds = (now - startTime) / 1000;
        const bytesPerSecond = elapsedSeconds > 0 ? downloadedBytes / elapsedSeconds : 0;
        const speedMb = (bytesPerSecond / 1024 / 1024).toFixed(1);

        sendUpdateStatus({
          step: 'downloading',
          progress: Math.min(progress, 99),
          speed: `${speedMb} MB/s`,
          log: `DOWNLOAD: Pobrano ${(downloadedBytes / 1024 / 1024).toFixed(1)} MB (${progress.toFixed(0)}%) [${speedMb} MB/s]`
        });
      }
    }

    fileStream.end();

    // Kluczowa poprawka Windows: Czekamy na zdarzenie 'close' (a nie tylko 'finish'), aby system operacyjny całkowicie zwolnił uchwyt pliku!
    await new Promise((resolve) => {
      let resolved = false;
      const done = () => { if (!resolved) { resolved = true; resolve(); } };
      fileStream.on('close', done);
      fileStream.on('finish', () => setTimeout(done, 300));
      fileStream.on('error', (e) => { console.error('fileStream error:', e); done(); });
    });

    // Krótka pauza (800ms) pozwalająca antywirusowi (np. Windows Defender) na zakończenie skanowania otwartego pliku w %TEMP%
    await new Promise(r => setTimeout(r, 800));

    sendUpdateStatus({
      step: 'installing',
      progress: 100,
      log: `SUCCESS: Pomyślnie pobrano instalator (${(downloadedBytes / 1024 / 1024).toFixed(1)} MB). Uruchamianie procedury instalacji...`
    });

    console.log(`Uruchamianie instalatora: ${targetPath}`);

    // Próba uruchomienia z pętlą ponownych prób (retry loop) na wypadek krótkotrwałego zablokowania przez inny proces
    let launched = false;
    let lastLaunchErr = null;

    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        console.log(`Próba ${attempt}/3 uruchomienia instalatora: ${targetPath}`);
        const openResult = await shell.openPath(targetPath);
        if (!openResult) {
          launched = true;
          break;
        } else {
          lastLaunchErr = openResult;
          console.warn(`shell.openPath próba ${attempt} zwróciła:`, openResult);
          const child = spawn(targetPath, [], { detached: true, stdio: 'ignore' });
          child.unref();
          launched = true;
          break;
        }
      } catch (err) {
        lastLaunchErr = err.message || err;
        console.warn(`Błąd uruchomienia instalatora (próba ${attempt}):`, lastLaunchErr);
        await new Promise(r => setTimeout(r, 1000));
      }
    }

    if (!launched) {
      throw new Error(`Nie udało się uruchomić pobranego instalatora: ${lastLaunchErr}`);
    }

    sendUpdateStatus({
      step: 'installing',
      log: 'INSTALL: Instalator został pomyślnie uruchomiony w tle. Zamykanie programu...'
    });

    // Zamykamy aplikację natychmiast, aby zwalniać pliki wykonywalne (Moto-Kartoteka.exe) przed próbną podmianą przez instalator!
    setTimeout(() => {
      try {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.destroy();
        }
      } catch (e) {}
      app.quit();
    }, 500);

  } catch (err) {
    console.error('Błąd bezpośredniego pobierania/instalacji:', err);
    sendUpdateStatus({
      step: 'failed',
      log: `ERROR: Błąd podczas pobierania lub uruchamiania instalatora: ${err.message || err}`
    });
  }
}

ipcMain.handle('get-app-version', () => {
  return getCurrentAppVersion();
});

// Obsługa IPC do ręcznego lub cichego sprawdzania aktualizacji
ipcMain.handle('check-for-updates', async (event, options) => {
  const silent = Boolean(options && options.silent);
  return await runCheckForUpdates(silent);
});

// Obsługa IPC do rozpoczęcia pobierania i instalowania aktualizacji
ipcMain.handle('start-download-update', async (event, updateInfo) => {
  console.log('Uruchamianie pobierania/instalacji aktualizacji...', updateInfo);
  const downloadUrl = updateInfo?.downloadUrl || updateInfo?.url;
  const version = updateInfo?.version;
  const fileName = updateInfo?.fileName || updateInfo?.name;
  await downloadAndInstallDirectly(downloadUrl, version, fileName);
});
