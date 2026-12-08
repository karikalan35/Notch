const { app, BrowserWindow, Tray, Menu, screen, ipcMain, clipboard, globalShortcut, nativeImage, dialog, shell, safeStorage } = require('electron');
const { spawn, execFile } = require('child_process');
const { colorFromBitmap } = require('./wallpaper');
const path = require('path');
const fs = require('fs');
const os = require('os');
const privacyLib = require('./privacy');
const ClipStore = require('./clipstore');
const Apps = require('./apps');
const Reminders = require('./reminders');
const Assistant = require('./assistant');
const AssistantKey = require('./assistantKey');

// The app is called Aether now, but its data stays in the folder it always used, so your settings, reminders and saved API key carry over.
app.setPath('userData', path.join(app.getPath('appData'), 'Atoll'));
app.setAppUserModelId('com.aether.notch');
if (!app.requestSingleInstanceLock()) app.quit();

// The window is only as big as the notch while it is closed (so files can be dropped on it),
// and grows while it is open.
// The window never changes size or position any more (resizing a transparent window flashed old pixels for a moment).
// Instead it is always the open size, and while the notch is closed or showing a toast it ignores the mouse everywhere
// except on the pill itself, so the empty area around the notch does not block the apps behind it.
const SIZE = { open: { w: 480, h: 220 } };
const PILL = { rest: { w: 200, h: 34 }, toast: { w: 270, h: 44 }, alert: { w: 400, h: 70 } };
let passthrough = false;                  // Ctrl held over the notch: clicks go to whatever is behind it
let win, tray, mode = 'rest';             // window size: rest | toast | open
let reminders;
let scale = 0.9;                     // size of the whole notch (1 = the original size); change it from the tray menu, Size
let onTop = true;                    // the pin: keep the notch above every other window
let last = '';
let clips, appStore;
const picked = new Set();            // files the user put on the shelf
const sysState = {};
let media = { none: true };
let privacy = { mic: [], cam: [], loc: [] }, privacyJson = '';
let installedCache = null, installedAt = 0;
const iconCache = new Map();
let quitting = false;
let sysPs = null, mediaPs = null, netPs = null;

const send = (ch, data) => { if (win && !win.isDestroyed()) win.webContents.send(ch, data); };

/* ---------- settings (customization) ---------- */
const TAB_KEYS = ['music', 'clip', 'rem', 'files', 'ctrl', 'apps', 'ai'];
const DEFAULTS = {
  onTop: true, scale: 0.9,
  surface: 'black', custom: '#1a1a22', alpha: 0.8, accent: '#ff7a45', autoAccent: false,
  corners: 50, rim: 30, shadow: 'subtle',
  motion: 'spring', speed: 100, stagger: true, reduce: false,
  offsetX: 0, offsetY: 0,
  order: TAB_KEYS.slice(),
  tabs: { music: true, clip: true, rem: true, files: true, ctrl: true, apps: true, ai: true },
  rest: { time: true, battery: true, dots: true, wave: true, icon: true, title: true },
  notify: { charging: true, full: true }, notifyMs: 3500,
  // the assistant (the API key itself is NOT here: it is kept encrypted in its own file)
  aiProvider: 'auto', aiModel: '', aiBaseUrl: '', aiStyle: 'normal', aiMemory: 10, aiTemp: 0.7
};
let S = JSON.parse(JSON.stringify(DEFAULTS));
let settingsWin = null;
const SURF = ['black', 'pure', 'graphite', 'translucent', 'rose', 'lavender', 'peach', 'custom'], MOT = ['spring', 'smooth', 'snap', 'linear'], SHADOWS = ['subtle', 'balanced', 'deep'];
const isHex = v => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
const clamp = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v)) ? Math.min(hi, Math.max(lo, v)) : d;
// only known keys with sensible values get through (the Settings window, imported files and the saved file are all treated as untrusted)
function sanitize(p, base) {
  const o = JSON.parse(JSON.stringify(base)); p = (p && typeof p === 'object') ? p : {};
  if (typeof p.onTop === 'boolean') o.onTop = p.onTop;
  if ('scale' in p) o.scale = clamp(p.scale, 0.7, 1.2, o.scale);
  if (SURF.includes(p.surface)) o.surface = p.surface;
  if (isHex(p.custom)) o.custom = p.custom.toLowerCase();
  if ('alpha' in p) o.alpha = clamp(p.alpha, 0.3, 1, o.alpha);
  if (isHex(p.accent)) { o.accent = p.accent.toLowerCase(); if (p.autoAccent !== true) o.autoAccent = false; }
  if (typeof p.autoAccent === 'boolean') o.autoAccent = p.autoAccent;
  if ('corners' in p) o.corners = Math.round(clamp(p.corners, 0, 100, o.corners));
  if ('rim' in p) o.rim = Math.round(clamp(p.rim, 0, 100, o.rim));
  if (SHADOWS.includes(p.shadow)) o.shadow = p.shadow;
  if (MOT.includes(p.motion)) o.motion = p.motion;
  if ('speed' in p) o.speed = Math.round(clamp(p.speed, 50, 250, o.speed));
  if (typeof p.stagger === 'boolean') o.stagger = p.stagger;
  if (typeof p.reduce === 'boolean') o.reduce = p.reduce;
  if ('offsetX' in p) o.offsetX = Math.round(clamp(p.offsetX, -1000, 1000, o.offsetX));
  if ('offsetY' in p) o.offsetY = Math.round(clamp(p.offsetY, 0, 300, o.offsetY));
  if ([2000, 3500, 6000].includes(p.notifyMs)) o.notifyMs = p.notifyMs;
  if (Array.isArray(p.order)) {
    const seen = [];
    p.order.forEach(k => { if (TAB_KEYS.includes(k) && !seen.includes(k)) seen.push(k); });
    TAB_KEYS.forEach(k => { if (!seen.includes(k)) seen.push(k); });
    o.order = seen;
  }
  ['tabs', 'rest', 'notify'].forEach(g => { if (p[g] && typeof p[g] === 'object') Object.keys(o[g]).forEach(k => { if (typeof p[g][k] === 'boolean') o[g][k] = p[g][k]; }); });
  if (['auto', ...Object.keys(Assistant.PROVIDERS)].includes(p.aiProvider)) o.aiProvider = p.aiProvider;
  if (typeof p.aiModel === 'string' && /^[\w.:\/@+\- ]{0,120}$/.test(p.aiModel)) o.aiModel = p.aiModel.trim();
  if (typeof p.aiBaseUrl === 'string') { const u = p.aiBaseUrl.trim(); o.aiBaseUrl = u === '' || (u.length <= 200 && /^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)[:\/])/.test(u)) ? u : o.aiBaseUrl; }
  if (['short', 'normal', 'detailed'].includes(p.aiStyle)) o.aiStyle = p.aiStyle;
  if ('aiMemory' in p) o.aiMemory = Math.round(clamp(p.aiMemory, 2, 30, o.aiMemory));
  if ('aiTemp' in p) o.aiTemp = Math.round(clamp(p.aiTemp, 0, 1, o.aiTemp) * 20) / 20;
  if (!Object.values(o.tabs).some(Boolean)) o.tabs.music = true;                // at least one tab stays
  return o;
}
function persist() { try { fs.writeFileSync(path.join(app.getPath('userData'), 'settings.json'), JSON.stringify(S)); } catch (e) {} }
function loadSettings() {
  try { S = sanitize(JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'settings.json'), 'utf8')), DEFAULTS); } catch (e) { S = sanitize({}, DEFAULTS); }
  onTop = S.onTop; scale = S.scale;
}
const getSettings = () => Object.assign({}, S, { startup: app.getLoginItemSettings().openAtLogin });
function broadcast() {
  send('settings', getSettings());
  if (settingsWin && !settingsWin.isDestroyed()) settingsWin.webContents.send('settings', getSettings());
  buildTrayMenu();
}
function applyOnTopFlags() {
  if (!win || win.isDestroyed()) return;
  if (onTop) { win.setAlwaysOnTop(true, 'screen-saver'); win.moveTop(); } else win.setAlwaysOnTop(false);
}
/* accent from the wallpaper */
let wallTimer = null;
const wallMsg = m => { if (settingsWin && !settingsWin.isDestroyed()) settingsWin.webContents.send('wallpaper', m); };
async function wallpaperFile() {
  const cands = [];
  try {
    const out = await new Promise(res => execFile('reg', ['query', 'HKCU\\Control Panel\\Desktop', '/v', 'WallPaper'], { windowsHide: true }, (e, o) => res(e ? '' : o)));
    const m = String(out).match(/WallPaper\s+REG_SZ\s+(.+)/i);
    if (m && m[1].trim()) cands.push(m[1].trim());
  } catch (e) {}
  cands.push(path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Themes', 'TranscodedWallpaper'));
  return cands.find(p => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } });
}
async function matchWallpaper(announce) {
  try {
    const f = await wallpaperFile();
    if (!f) { if (announce) wallMsg('Could not find your wallpaper'); return; }
    const img = nativeImage.createFromBuffer(fs.readFileSync(f));
    if (img.isEmpty()) { if (announce) wallMsg('Could not read your wallpaper'); return; }
    const hex = colorFromBitmap(img.resize({ width: 48, height: 27 }).toBitmap());
    if (hex && S.autoAccent && hex !== S.accent) setSettings({ accent: hex, autoAccent: true });
    if (announce) wallMsg(hex ? 'Accent matched to your wallpaper' : 'Could not read your wallpaper');
  } catch (e) { if (announce) wallMsg('Could not read your wallpaper'); }
}
function syncWallTimer() {
  clearInterval(wallTimer); wallTimer = null;
  if (S.autoAccent) { matchWallpaper(true); wallTimer = setInterval(() => matchWallpaper(false), 60000); }
}
function setSettings(p) {
  const prev = S;
  S = sanitize(p, S);
  if (S.scale !== prev.scale) { scale = S.scale; if (win && !win.isDestroyed()) win.webContents.setZoomFactor(scale); ignoring = null; updateIgnore(); }
  if (S.offsetX !== prev.offsetX || S.offsetY !== prev.offsetY) { if (win && !win.isDestroyed()) { place(); ignoring = null; updateIgnore(); } }
  if (S.onTop !== prev.onTop) { onTop = S.onTop; applyOnTopFlags(); send('ontop', onTop); }
  if (S.autoAccent !== prev.autoAccent) syncWallTimer();
  if (p && typeof p.startup === 'boolean') app.setLoginItemSettings({ openAtLogin: p.startup });
  persist(); broadcast();
  if (['aiProvider', 'aiModel', 'aiBaseUrl', 'aiStyle', 'aiMemory', 'aiTemp'].some(k => prev[k] !== S[k])) aiChanged();
}
function openSettingsWindow(page) {
  page = page === 'assistant' ? page : '';                  // the only page that can be asked for directly
  if (settingsWin && !settingsWin.isDestroyed()) { if (settingsWin.isMinimized()) settingsWin.restore(); settingsWin.show(); settingsWin.focus(); if (page) settingsWin.webContents.send('goto', page); return; }
  settingsWin = new BrowserWindow({
    width: 1040, height: 760, minWidth: 820, minHeight: 560, title: 'Aether Settings', icon: path.join(__dirname, 'assets', 'icon.png'), backgroundColor: '#0b0d12',
    autoHideMenuBar: true, show: false,
    webPreferences: { preload: path.join(__dirname, 'settings-preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  settingsWin.removeMenu();
  settingsWin.loadFile('settings.html', page ? { query: { page } } : undefined);
  settingsWin.once('ready-to-show', () => { settingsWin.show(); settingsWin.focus(); });
  settingsWin.on('closed', () => { settingsWin = null; });
}

/* ---------- window ---------- */
let ignoring = null;
function updateIgnore(p) {
  if (!win || win.isDestroyed()) return;
  let want = false;                                         // open / reminder screen: the whole window takes the mouse
  const pill = PILL[mode];
  if (pill) {
    const b = win.getBounds(), cx = b.x + b.width / 2, c = p || screen.getCursorScreenPoint();
    const pw = pill.w * scale, ph = pill.h * scale;
    const mg = ignoring === false ? 26 : 14;                // wider margin to stay interactive than to become interactive: no flapping at the edge
    const over = c.x >= cx - pw / 2 - mg && c.x <= cx + pw / 2 + mg && c.y >= b.y && c.y <= b.y + ph + (mg > 20 ? 14 : 8);
    want = !over;                                           // closed: click-through, except right on the pill (so files can still be dropped on it)
  }
  if (passthrough) want = true;
  if (want === ignoring) return;
  ignoring = want;
  try { win.setIgnoreMouseEvents(want, { forward: true }); } catch (e) {}
}
function place() {
  const d = screen.getPrimaryDisplay(), s = SIZE.open;
  const x = d.bounds.x + (d.bounds.width - s.w) / 2 + S.offsetX;
  win.setBounds({ x: Math.round(Math.min(d.bounds.x + d.bounds.width - s.w + 100, Math.max(d.bounds.x - 100, x))), y: d.bounds.y + S.offsetY, width: s.w, height: s.h });
}
function keepOnTop() {
  if (!win || win.isDestroyed() || !win.isVisible() || !onTop) return;
  // only re-assert when needed: doing both every 1.5 s made some PCs flash the notch
  if (!win.isAlwaysOnTop()) win.setAlwaysOnTop(true, 'screen-saver');
  if (++topTick % 4 === 0) win.moveTop();
}
let topTick = 0;
function toggle() { if (win.isVisible()) win.hide(); else { win.showInactive(); keepOnTop(); } }
function buildTrayMenu() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Settings…', click: openSettingsWindow },
    { type: 'separator' },
    { label: 'Show or hide the notch', click: toggle },
    { label: 'Always on top', type: 'checkbox', checked: onTop, click: i => applyOnTop(i.checked, true) },
    { label: 'Start with Windows', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin,
      click: i => app.setLoginItemSettings({ openAtLogin: i.checked }) },
    { label: 'Size', submenu: [
      { label: 'Small', type: 'radio', checked: scale === 0.8, click: () => applyScale(0.8) },
      { label: 'Medium', type: 'radio', checked: scale === 0.9, click: () => applyScale(0.9) },
      { label: 'Normal', type: 'radio', checked: scale === 1, click: () => applyScale(1) }
    ] },
    { label: 'Test notifications', submenu: [
      { label: 'Charger connected', click: () => send('note-test', 'charging') },
      { label: 'Battery full', click: () => send('note-test', 'full') },
      { label: 'Reminder', click: () => send('note-test', 'reminder') }
    ] },
    { type: 'separator' },
    { label: 'Quit Aether', click: () => app.quit() }
  ]));
}
function applyScale(s) { setSettings({ scale: s }); }
function applyOnTop(on, notify) { setSettings({ onTop: !!on }); if (!notify) return; }
function createWindow() {
  win = new BrowserWindow({
    width: SIZE.open.w, height: SIZE.open.h,
    frame: false, transparent: true, resizable: false, movable: false,
    hasShadow: false, skipTaskbar: true, alwaysOnTop: onTop,
    focusable: false, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  win.setAlwaysOnTop(onTop, 'screen-saver');
  place();
  win.loadFile('index.html');
  win.webContents.on('did-finish-load', () => win.webContents.setZoomFactor(scale));
  win.once('ready-to-show', () => win.showInactive());
  screen.on('display-metrics-changed', place);
  setInterval(keepOnTop, 1500);
  // Chromium does not always send mouseleave (the window is not focusable and it resizes under the cursor),
  // so the real cursor position is sent to the page, which decides whether the cursor is still on the notch.
  setInterval(() => {
    if (!win || win.isDestroyed() || !win.isVisible()) return;
    const p = screen.getCursorScreenPoint(), b = win.getBounds();
    send('cursor', { x: (p.x - b.x) / scale, y: (p.y - b.y) / scale });      // in the page's own (zoomed) units
    updateIgnore(p);
  }, 80);       // stay above full-screen windows, the taskbar and the Start menu (only while the pin is on)
}

/* ---------- PowerShell helpers (Windows only) ---------- */
function startHelper(script, onLine, onExit) {
  if (process.platform !== 'win32') return null;
  try {
    const p = spawn('powershell.exe', ['-NoProfile', '-NoLogo', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, script)], { windowsHide: true });
    let buf = '';
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', d => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (line) onLine(line); }
    });
    p.on('error', () => {});
    p.on('exit', () => { if (onExit) onExit(); });
    return p;
  } catch (e) { return null; }
}
// a helper that stops by accident is started again (a few times)
function runHelper(script, onLine, assign, tries = 0) {
  const p = startHelper(script, onLine, () => {
    if (!quitting && tries < 5) setTimeout(() => runHelper(script, onLine, assign, tries + 1), 1500);
  });
  assign(p);
  return p;
}
const write = (p, line) => { try { if (p && p.stdin.writable) p.stdin.write(line + '\n'); } catch (e) {} };

const SYS_KEYS = ['vol', 'bri', 'mic', 'wifi', 'bt', 'air', 'dark', 'night'];
function onSysLine(l) {
  const sp = l.indexOf(' '), k = sp < 0 ? l : l.slice(0, sp), v = sp < 0 ? '' : l.slice(sp + 1);
  if (k === 'err') sysState['err_' + v] = true;
  else if (SYS_KEYS.includes(k)) { sysState[k] = Number(v); delete sysState['err_' + k]; }
  send('sys', sysState);
}
let artKey = '', artData = '';
function onMediaLine(l) {
  try {
    const m = JSON.parse(l);
    if (m.none) { media = m; }
    else {
      if (m.key !== artKey) { artKey = m.key; artData = ''; }
      if (m.art) artData = m.art;
      media = Object.assign({}, m, { art: artData });
    }
    send('media', m);          // the cover is only sent when it changes; the notch keeps the last one for the same track
  } catch (e) {}
}
function onNetLine(l) {
  const sp = l.indexOf(' '), k = l.slice(0, sp);
  try { send('net', { k, v: JSON.parse(l.slice(sp + 1)) }); } catch (e) {}
}
function ensureNet() { if (!netPs) runHelper('net.ps1', onNetLine, p => { netPs = p; }); }

/* ---------- icons ---------- */
async function iconFor(p) {
  if (!p) return '';
  if (iconCache.has(p)) return iconCache.get(p);
  let url = '';
  try {
    let target = p;
    if (/\.lnk$/i.test(p)) { try { const t = shell.readShortcutLink(p).target; if (t && fs.existsSync(t)) target = t; } catch (e) {} }
    const img = await app.getFileIcon(target, { size: 'large' });
    url = img.isEmpty() ? '' : img.toDataURL();
  } catch (e) {}
  iconCache.set(p, url);
  return url;
}

/* ---------- app start ---------- */
app.whenReady().then(() => {
  const dataDir = app.getPath('userData');
  loadSettings();
  aiKey = new AssistantKey(path.join(dataDir, 'assistant.key'), safeStorage);
  if (S.autoAccent) setTimeout(syncWallTimer, 1500);
  clips = new ClipStore(path.join(dataDir, 'pinned-clips.json'));
  appStore = new Apps.AppStore(path.join(dataDir, 'apps.json'));
  reminders = new Reminders(path.join(dataDir, 'reminders.json'));

  createWindow();

  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray.png')));
  tray.setToolTip('Aether');
  tray.on('click', toggle);
  buildTrayMenu();
  globalShortcut.register('Control+Alt+N', toggle);

  runHelper('system.ps1', onSysLine, p => { sysPs = p; write(p, 'get'); });
  runHelper('media.ps1', onMediaLine, p => { mediaPs = p; });

  if (process.platform === 'win32') {
    let busy = false;
    setInterval(async () => {
      if (busy) return; busy = true;
      try {
        const next = await privacyLib.readAll();
        const j = JSON.stringify(next);
        if (j !== privacyJson) { privacyJson = j; privacy = next; send('privacy', next); }
      } catch (e) {}
      busy = false;
    }, 1500);
  }

  // scheduled reminders: when one is due the notch opens its notification screen (it is shown again if it was hidden)
  setInterval(() => {
    if (!win || win.isDestroyed() || win.webContents.isLoading() || !reminders || !reminders.hasDue(Date.now())) return;
    const hidden = !win.isVisible();
    if (hidden) { win.showInactive(); keepOnTop(); }
    reminders.due(Date.now()).forEach(r => send('reminder', { id: r.id, text: r.text, at: r.at, wasHidden: hidden }));
  }, 1000);

  // clipboard history (clipboard.readText() can return text or a Promise depending on the Electron version)
  let polling = false;
  setInterval(async () => {
    if (polling) return; polling = true;
    try {
      const t = String((await clipboard.readText()) || '').trim().slice(0, 300);
      if (t && t !== last) { last = t; clips.add(t); send('clips', clips.list()); }
    } catch (e) {}
    polling = false;
  }, 700);
});

/* ---------- window ---------- */
ipcMain.handle('size', (_, m) => { mode = m === true ? 'open' : (m === 'toast' || m === 'alert') ? m : 'rest'; updateIgnore();
  if (win && !win.isDestroyed() && !onTop) {                // not pinned: a notification still comes to the front, then goes back
    if (mode === 'toast' || mode === 'alert') { win.setAlwaysOnTop(true, 'screen-saver'); win.moveTop(); }
    else win.setAlwaysOnTop(false);
  }
  return true;
});
ipcMain.handle('focusable', (_, on) => { win.setFocusable(!!on); if (on) win.focus(); return true; });
ipcMain.on('hide', () => win.hide());
ipcMain.handle('ontop-get', () => onTop);
ipcMain.on('ontop-set', (_, on) => { if (typeof on === 'boolean' && on !== S.onTop) { S.onTop = on; onTop = on; applyOnTopFlags(); persist(); broadcast(); } });
ipcMain.on('open-settings', (e, page) => openSettingsWindow(page));
ipcMain.on('passthrough', (_, on) => { passthrough = !!on; ignoring = null; updateIgnore(); });
ipcMain.on('rest-w', (_, w) => { if (typeof w === 'number' && w >= 150 && w <= 420) PILL.rest.w = w; });
ipcMain.handle('display-info', () => { const d = screen.getPrimaryDisplay(), n = screen.getAllDisplays().length; return { label: 'Primary display (' + d.size.width + ' \u00d7 ' + d.size.height + ')' + (n > 1 ? ' \u2022 ' + n + ' screens' : '') }; });
ipcMain.handle('app-info', () => ({ name: app.getName(), version: app.getVersion(), platform: process.platform === 'win32' ? 'Windows' : process.platform }));
ipcMain.handle('settings-export', async () => {
  const opts = { title: 'Export Aether settings', defaultPath: 'aether-settings.json', filters: [{ name: 'JSON', extensions: ['json'] }] };
  const r = settingsWin && !settingsWin.isDestroyed() ? await dialog.showSaveDialog(settingsWin, opts) : await dialog.showSaveDialog(opts);
  if (r.canceled || !r.filePath) return { ok: false };
  try { fs.writeFileSync(r.filePath, JSON.stringify(S, null, 2)); return { ok: true, name: path.basename(r.filePath) }; } catch (e) { return { ok: false, error: 'Could not save that file' }; }
});
ipcMain.handle('settings-import', async () => {
  const opts = { title: 'Import Aether settings', filters: [{ name: 'JSON', extensions: ['json'] }], properties: ['openFile'] };
  const r = settingsWin && !settingsWin.isDestroyed() ? await dialog.showOpenDialog(settingsWin, opts) : await dialog.showOpenDialog(opts);
  if (r.canceled || !r.filePaths[0]) return { ok: false };
  try {
    const j = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8'));
    if (!j || typeof j !== 'object' || Array.isArray(j)) return { ok: false, error: 'That file is not an Aether settings file' };
    setSettings(j); return { ok: true };
  } catch (e) { return { ok: false, error: 'Could not read that file' }; }
});
ipcMain.on('test', (_, kind) => { if (kind === 'anim' || kind === 'note') send('test', kind); });
ipcMain.handle('settings-get', () => getSettings());
ipcMain.handle('settings-set', (_, p) => { setSettings(p); return getSettings(); });
ipcMain.handle('settings-reset', () => { setSettings(JSON.parse(JSON.stringify(DEFAULTS))); return getSettings(); });

/* ---------- the assistant ---------- */
let aiKey = null, aiJob = null;
const fromNotch = e => win && !win.isDestroyed() && e.sender === win.webContents;
const fromSettings = e => settingsWin && !settingsWin.isDestroyed() && e.sender === settingsWin.webContents;
function aiChanged() {
  send('ai-changed');
  if (settingsWin && !settingsWin.isDestroyed()) settingsWin.webContents.send('ai-changed');
}
function aiState() {
  const key = aiKey ? aiKey.get() : '';
  const r = Assistant.resolve(S, key);
  return { hasKey: !!key, provider: r.id, providerName: r.name, model: Assistant.currentModel(S, key), name: Assistant.NAME, ready: !!key && !!r.base };
}
ipcMain.handle('ai-state', e => (fromNotch(e) || fromSettings(e)) ? aiState() : null);
ipcMain.on('ai-send', async (e, req) => {
  if (!fromNotch(e) || !req || typeof req.id !== 'number') return;
  const id = req.id, key = aiKey ? aiKey.get() : '';
  if (aiJob) { try { aiJob.ctl.abort(); } catch (x) {} }          // one answer at a time
  if (!key) return send('ai-error', { id, code: 'nokey', message: 'Add your API key in Aether Settings first.' });
  const messages = Assistant.prepareMessages(req.messages, S.aiMemory);
  if (!messages.length || messages[messages.length - 1].role !== 'user') return send('ai-error', { id, code: 'request', message: 'Nothing to answer.' });
  const ctl = new AbortController(); aiJob = { id, ctl };
  try {
    await Assistant.streamChat({ cfg: S, key, messages, signal: ctl.signal, onToken: t => send('ai-token', { id, t }) });
    send('ai-done', { id });
  } catch (err) {
    send('ai-error', { id, code: err.code || 'error', message: err.code ? err.message : 'Something went wrong. Try again.' });
  } finally { if (aiJob && aiJob.id === id) aiJob = null; }
});
ipcMain.on('ai-stop', e => { if (fromNotch(e) && aiJob) { try { aiJob.ctl.abort(); } catch (x) {} } });
// the Settings window: key, test, models (the key is only ever read here, never sent to a page)
ipcMain.handle('ai-defaults', e => {
  if (!fromSettings(e)) return null;
  const providers = {}; Object.keys(Assistant.PROVIDERS).forEach(k => { const p = Assistant.PROVIDERS[k]; providers[k] = { name: p.name, model: p.model, base: p.base }; });
  return { providers };
});
ipcMain.handle('ai-key-status', e => {
  if (!fromSettings(e)) return null;
  const key = aiKey.get(), r = Assistant.resolve(S, key);
  return { available: aiKey.available(), has: !!key, hint: aiKey.hint(), detected: key ? Assistant.detectProvider(key) : '', provider: r.id, providerName: r.name, model: Assistant.currentModel(S, key) };
});
ipcMain.handle('ai-key-set', (e, k) => {
  if (!fromSettings(e)) return { ok: false, message: 'Not allowed.' };
  try { aiKey.set(k); } catch (err) { return { ok: false, message: err.message }; }
  const d = Assistant.detectProvider(aiKey.get());
  if (S.aiProvider === 'auto' && d !== 'custom' && !S.aiModel) { /* the provider default model is used until you pick one */ }
  aiChanged();
  return { ok: true, detected: d, detectedName: Assistant.PROVIDERS[d].name, hint: aiKey.hint() };
});
ipcMain.handle('ai-key-clear', e => { if (!fromSettings(e)) return false; aiKey.clear(); if (aiJob) { try { aiJob.ctl.abort(); } catch (x) {} } aiChanged(); return true; });
ipcMain.handle('ai-test', async e => {
  if (!fromSettings(e)) return { ok: false, message: 'Not allowed.' };
  const key = aiKey.get();
  if (!key) return { ok: false, message: 'Add your API key first.' };
  const t0 = Date.now();
  try {
    let used = '';
    const text = await Assistant.streamChat({ cfg: Object.assign({}, S, { aiStyle: 'short' }), key, maxTokens: 24, onModel: m => { used = m; }, messages: [{ role: 'user', content: 'Reply with just the word OK.' }] });
    return { ok: true, message: 'Connected' + (used || S.aiModel ? ' using ' + (used || S.aiModel) : '') + '. Reply: ' + text.trim().slice(0, 40), ms: Date.now() - t0 };
  } catch (err) { return { ok: false, message: err.code ? err.message : 'The test failed.' }; }
});
ipcMain.handle('ai-models', async e => {
  if (!fromSettings(e)) return { ok: false, models: [] };
  const key = aiKey.get();
  if (!key) return { ok: false, models: [], message: 'Add your API key first.' };
  try { return { ok: true, models: await Assistant.listModels({ cfg: S, key }) }; }
  catch (err) { return { ok: false, models: [], message: err.code ? err.message : 'Could not load the model list.' }; }
});

ipcMain.on('dbg', (_, t) => { try { fs.appendFileSync(path.join(os.tmpdir(), 'islet-hover.log'), new Date().toISOString() + ' ' + String(t).slice(0, 300) + '\n'); } catch (e) {} });

/* ---------- clipboard ---------- */
ipcMain.handle('clips', () => clips.list());
ipcMain.on('clip-copy', async (_, id) => { const it = clips.find(id); if (it) { last = it.text; try { await clipboard.writeText(it.text); } catch (e) {} } });
ipcMain.on('clip-del', (_, id) => { clips.del(id); send('clips', clips.list()); });
ipcMain.on('clip-pin', (_, id) => { clips.pin(id); send('clips', clips.list()); });
ipcMain.on('clip-clear', () => { clips.clear(); send('clips', clips.list()); });

/* ---------- media, system controls, network ---------- */
ipcMain.handle('media-state', () => media);
ipcMain.on('media', (_, cmd, val) => {
  if (['toggle', 'next', 'prev', 'shuffle', 'repeat'].includes(cmd)) write(mediaPs, cmd);
  else if (cmd === 'seek' && Number.isFinite(val)) write(mediaPs, 'seek ' + Math.max(0, Math.round(val)));
  else if (cmd === 'select' && typeof val === 'string' && val) write(mediaPs, 'select ' + val.replace(/[\r\n]/g, '').slice(0, 300));
});
ipcMain.handle('sys-state', () => sysState);
ipcMain.on('sys', (_, cmd, val) => {
  if (SYS_KEYS.includes(cmd)) write(sysPs, cmd + ' ' + Math.max(0, Math.min(100, Math.round(Number(val) || 0))));
});
ipcMain.on('net', (_, cmd, arg) => {
  if (!['wifiscan', 'wifidisc', 'wificonn', 'btscan', 'btnearby', 'btconn', 'btdisc', 'btpair'].includes(cmd)) return;
  ensureNet();
  if (cmd === 'wificonn') {
    if (!arg || typeof arg.ssid !== 'string' || !arg.ssid) return;
    const j = { ssid: arg.ssid.slice(0, 64), pass: String(arg.pass || '').slice(0, 64), auth: String(arg.auth || '').slice(0, 40) };
    write(netPs, 'wificonn ' + Buffer.from(JSON.stringify(j), 'utf8').toString('base64'));
  } else if (cmd === 'btconn' || cmd === 'btdisc' || cmd === 'btpair') {
    if (typeof arg === 'string' && /^[0-9A-Fa-f]{12}$/.test(arg)) write(netPs, cmd + ' ' + arg.toUpperCase());      // a Bluetooth address and nothing else
  } else write(netPs, cmd);
});
ipcMain.handle('privacy-state', () => privacy);
ipcMain.handle('icon', (_, p) => {
  if (typeof p !== 'string' || !p) return '';
  if (Apps.UWP.test(p)) {                                   // Store app: its logo picture from the scan or from the saved shortcut
    const hit = (installedCache || []).concat(appStore.list()).find(a => a.path === p && a.icon);
    try { return hit && /\.png$/i.test(hit.icon) && fs.existsSync(hit.icon) ? 'data:image/png;base64,' + fs.readFileSync(hit.icon).toString('base64') : ''; } catch (e) { return ''; }
  }
  return fs.existsSync(p) ? iconFor(p) : '';
});

/* ---------- files: shelf, drop in, drag out ---------- */
function addFiles(paths) {
  const out = [];
  for (const p of paths || []) {
    try { if (typeof p === 'string' && fs.statSync(p).isFile()) { picked.add(p); out.push({ path: p, name: path.basename(p) }); } } catch (e) {}
  }
  return out;
}
ipcMain.handle('pick-files', async () => {
  const r = await dialog.showOpenDialog({ properties: ['openFile', 'multiSelections'] });
  return r.canceled ? [] : addFiles(r.filePaths);
});
ipcMain.handle('add-files', (_, paths) => addFiles(paths));
ipcMain.on('open-file', (_, p) => { if (picked.has(p)) shell.openPath(p); });
// dragging a shelf file out onto the desktop, a folder, a chat window...: the OS gets the real file (a copy, not a move)
ipcMain.on('drag-out', async (e, p) => {
  if (!picked.has(p) || !fs.existsSync(p)) return;
  const icon = await app.getFileIcon(p, { size: 'normal' }).catch(() => null);
  try { e.sender.startDrag({ file: p, icon: icon && !icon.isEmpty() ? icon : nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray.png')) }); } catch (err) {}
});

/* ---------- reminders ---------- */
ipcMain.handle('rem-list', () => reminders.list());
ipcMain.handle('rem-add', (_, r) => { if (r && typeof r.text === 'string') reminders.add(r.text, r.at); return reminders.list(); });
ipcMain.handle('rem-del', (_, id) => reminders.del(String(id)));

/* ---------- applications ---------- */
ipcMain.handle('apps-list', () => appStore.list());
ipcMain.handle('apps-installed', async () => {
  if (!installedCache || Date.now() - installedAt > 60000) {
    const shortcuts = Apps.scanStartMenu();
    installedCache = shortcuts; installedAt = Date.now();      // shortcuts are usable at once; Store apps are added when the scan ends
    installedCache = Apps.mergeApps(shortcuts, await Apps.scanStoreApps()); installedAt = Date.now();
  }
  return installedCache;
});
ipcMain.handle('apps-add', (_, a) => {
  if (a && typeof a.path === 'string' && Apps.UWP.test(a.path)) {
    const hit = (installedCache || []).find(x => x.path === a.path);            // trust our own scan, not what the page sends
    if (hit) appStore.add({ name: hit.name.slice(0, 80), path: hit.path, icon: hit.icon });
  } else if (a && typeof a.path === 'string' && fs.existsSync(a.path)) appStore.add({ name: String(a.name || path.basename(a.path)).slice(0, 80), path: a.path });
  return appStore.list();
});
ipcMain.handle('apps-browse', async () => {
  const r = await dialog.showOpenDialog({
    title: 'Choose an application',
    defaultPath: process.env.ProgramFiles || undefined,
    filters: [{ name: 'Applications and shortcuts', extensions: ['exe', 'lnk'] }],
    properties: ['openFile']
  });
  if (!r.canceled && r.filePaths[0]) appStore.add({ name: path.basename(r.filePaths[0]).replace(/\.(exe|lnk)$/i, ''), path: r.filePaths[0] });
  return appStore.list();
});
ipcMain.handle('apps-remove', (_, p) => appStore.remove(p));
ipcMain.on('apps-launch', (_, p) => {
  const ok = appStore.has(p) || (installedCache || []).some(a => a.path === p);
  if (!ok) return;
  if (Apps.UWP.test(p)) { try { spawn('explorer.exe', [p], { detached: true, stdio: 'ignore' }).unref(); } catch (e) {} }
  else shell.openPath(p);
});

app.on('before-quit', () => { quitting = true; });
app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  // closing a helper's input lets it put things back (screen colours) before it exits
  [sysPs, mediaPs, netPs].forEach(p => { try { if (p) { p.stdin.end(); setTimeout(() => { try { p.kill(); } catch (e) {} }, 1500); } } catch (e) {} });
});
app.on('window-all-closed', () => app.quit());
