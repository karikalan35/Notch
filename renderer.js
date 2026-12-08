const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const n = $('#notch');
let cfg = null;                                   // the settings from the Settings window
const cfg_rest = k => !cfg || cfg.rest[k] !== false;
// the part of the closed notch that shows what is playing: bars, icon and title can each be switched off (all three off hides it)
const miniShown = s => !s || ['wave', 'icon', 'title'].some(k => s.rest[k] !== false);
let lastRestW = 0;
// (declared up here: paintMedia() runs while the script is still loading, so these must exist before it)
const KIND_SVG = {
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  video: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.2 9.4v5.2l4.4-2.6z" fill="#fff" stroke="none"/>'
};
const VIDEO_APP = /vlc|mpv|potplayer|mpc-|video\.ui|movies|netflix|primevideo|disney|plex|kodi|stremio|kmplayer|smplayer|celluloid/i;
const VIDEO_TITLE = /\.(mp4|mkv|avi|mov|webm|wmv|m4v|flv)\b|\b(trailer|official video|full movie|episode|s\d{1,2}e\d{1,2})\b/i;
let artWide = false, artShapeKey = '', shownKind = '';

const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const ic = { pause: '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>', play: '<path d="M7 4v16l13-8z"/>' };

/* ================= open / close =================
   The window is small while the notch is closed, so files can be dropped on it, and grows while it is open. */
let inside = false, winBig = false, closeT, shrinkT, holdUntil = 0;
const picking = () => !$('#picker').hidden;
const subOpen = () => !$('#sub').hidden;
const remindOpen = () => remFocus;                       // the notch stays open while you are typing a reminder
const typing = () => !!document.activeElement && ['spw', 'psearch'].includes(document.activeElement.id);   // typing a Wi-Fi password or searching apps
const hold = () => holdUntil > Date.now() || typing() || remindOpen();
/* hold Ctrl and move the mouse over the notch: it turns see-through and lets clicks reach what is behind it (browser tabs...).
   The window cannot read the keyboard, so the Ctrl state comes from the mouse events themselves. */
let peek = false, peekT;
function setPeek(on) {
  if (on === peek) return;
  peek = on; n.classList.toggle('peek', on); window.islet.passthrough(on);
  if (on && n.dataset.s === 'open') closeNotch();
}
document.addEventListener('mousemove', e => {
  setPeek(e.ctrlKey);
  clearTimeout(peekT);
  if (peek) peekT = setTimeout(() => setPeek(false), 1500);    // no movement for a moment: hand the notch back
}, true);
async function openNotch(tab) {
  if (peek) return;
  clearTimeout(closeT); clearTimeout(shrinkT);
  if (n.dataset.s === 'toast') { clearTimeout(noteT); noteBusy = false; }       // hovering a battery toast opens the notch instead
  if (!winBig) { winBig = true; await window.islet.size(true); }
  n.dataset.s = 'open';
  if (tab) setTab(tab);
}
function closeOverlays() { if (!$('#sub').hidden) closeSub(); if (!$('#picker').hidden) closePicker(); }   // the Wi-Fi, Bluetooth and app-picker panels never stay open behind the scenes
function closeNotch() {
  n.dataset.s = 'rest'; releaseKeys(); closeOverlays();
  clearTimeout(shrinkT);
  shrinkT = setTimeout(() => { winBig = false; window.islet.size(false); }, 650);   // shrink after the closing animation
}
// opening and closing follow the real cursor position (below), not mouseenter/mouseleave: Chromium keeps a stale
// mouse position when the cursor leaves the non-focusable window and replays it as a fake mouseenter, which re-opened the notch
setInterval(() => { if (n.dataset.s === 'open' && !inside && !hold()) closeNotch(); }, 1000);
// the real cursor position (from the main process) is the truth; mouseenter/mouseleave can be missed.
// Checked on every tick (not only when the position changes), so nothing can keep the notch open once the cursor is away.
let outSince = 0, dbgAt = 0, opening = false, inSince = 0, flickLog = 0;
const opens = [];
window.islet.onCursor(c => {
  const r = n.getBoundingClientRect(), m = n.dataset.s === 'open' ? 10 : 3;       // wider margin to stay open than to open: no flapping on the edge
  inside = c.x >= r.left - m && c.x <= r.right + m && c.y >= r.top - m && c.y <= r.bottom + m;
  if (n.dataset.s === 'alert') { alertPaused = inside; return; }       // the reminder screen stays; hovering it pauses its countdown
  if (!inside) inSince = 0;
  if (inside && !peek && n.dataset.s !== 'open' && !opening) {
    if (!inSince) inSince = Date.now();
    if (Date.now() - inSince >= 90) {                       // the cursor has to stay for a moment: passing by does not open it
      opens.push(Date.now()); while (opens.length && Date.now() - opens[0] > 6000) opens.shift();
      if (opens.length >= 4 && Date.now() - flickLog > 10000) { flickLog = Date.now(); window.islet.log('opened ' + opens.length + 'x in 6s: cursor ' + Math.round(c.x) + ',' + Math.round(c.y) + ' notch ' + Math.round(r.left) + '-' + Math.round(r.right) + ' x ' + Math.round(r.bottom)); }
      opening = true; openNotch().finally(() => { opening = false; });
    }
  }
  if (n.dataset.s !== 'open' || inside) { outSince = 0; return; }
  if (!outSince) outSince = Date.now();
  if (hold()) {                                           // why it is being kept open (written to %TEMP%\islet-hover.log)
    if (Date.now() - outSince > 5000 && Date.now() - dbgAt > 5000) {
      dbgAt = Date.now();
      window.islet.log('kept open: holdUntil=' + Math.max(0, holdUntil - Date.now()) + 'ms picker=' + picking() + ' sub=' + subOpen());
    }
    return;
  }
  if (Date.now() - outSince > 350) { outSince = 0; closeNotch(); }
});
$('#hide').onclick = () => window.islet.hide();

/* pin: when on, the notch stays above every other window; when off it behaves like a normal window */
let onTop = true;
function paintPin() {
  $('#pin').setAttribute('aria-pressed', onTop);
  const t = onTop ? 'Always on top: on (click to turn off)' : 'Always on top: off (click to turn on)';
  $('#pin').title = t; $('#pin').setAttribute('aria-label', t);
}
$('#pin').onclick = () => { onTop = !onTop; paintPin(); window.islet.setOnTop(onTop); };
window.islet.getOnTop().then(v => { onTop = v; paintPin(); });
window.islet.onOnTop(v => { onTop = v; paintPin(); });
paintPin();

/* ================= tabs ================= */
let tabswT;
function setTab(k) {
  closeOverlays();
  $$('.tabs button').forEach(x => x.setAttribute('aria-selected', x.dataset.tab === k));
  $$('.pane').forEach(p => p.hidden = p.dataset.pane !== k);
  n.classList.add('tabsw'); clearTimeout(tabswT); tabswT = setTimeout(() => n.classList.remove('tabsw'), 380);
  n.dataset.t = k;
  fitNotch();
  if (k === 'apps') loadApps();
  if (k === 'rem') enterRem(); else if (k !== 'ai') releaseKeys();
  if (k === 'ai') enterAi();
}
$$('.tabs button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));

/* Controls and Files get exactly the height of their content (no empty strip at the bottom).
   Every other tab keeps the Media height, and scrolls when it has more than fits. */
function fitNotch() {
  const tab = n.dataset.t;
  if (tab !== 'ctrl' && tab !== 'files' && tab !== 'rem' && tab !== 'ai') { n.style.removeProperty('--oh'); return; }
  const pane = document.querySelector('.pane[data-pane="' + tab + '"]');
  if (!pane || pane.hidden) return;
  let bottom = 0;
  [...pane.children].forEach(c => {
    const cs = getComputedStyle(c);
    if (cs.position === 'absolute' || cs.display === 'none') return;                     // overlays (Wi-Fi list) do not count
    bottom = Math.max(bottom, c.offsetTop + c.offsetHeight);
  });
  const need = pane.offsetTop + bottom + (tab === 'ctrl' ? 18 : tab === 'rem' || tab === 'ai' ? 14 : 10);                      // room under the content (Controls gets more, its tiles sit near the rounded corners)
  n.style.setProperty('--oh', Math.round(Math.min(Math.max(need, 150), tab === 'files' ? 214 : 230)) + 'px');
}
let fitRaf = 0;
new MutationObserver(() => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(fitNotch); })
  .observe(document.querySelector('.Lo'), { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'style'], characterData: true });

/* ================= closed notch: time, battery, privacy dots ================= */
function clockTick() {
  const d = new Date();
  const t = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  $('#rd').textContent = d.toLocaleDateString([], { weekday: 'short' }) + ' ' + d.getDate();
  $('#rt').textContent = t;
}
clockTick(); setInterval(clockTick, 5000);
if (navigator.getBattery) navigator.getBattery().then(b => {
  const show = () => {
    const pct = Math.round(b.level * 100);
    $('#rb').textContent = pct + '%';
    $('#bfill').setAttribute('width', String(Math.max(1, 12 * b.level)));
    $('.bat').style.color = !b.charging && pct <= 15 ? '#ff453a' : '';
    $('.bat').classList.toggle('chg', b.charging);
  };
  show();
  let wasCharging = b.charging, fullShown = b.charging && b.level >= 0.995;       // nothing is announced for the state the app starts in
  // Some laptops flip "charging" on and off many times a minute when they sit at 100%. Each flip used to pop a pill out of
  // the notch, which looked like random opening and closing. Now the state must stay the same for 1.5 s, and a pill
  // appears at most once every 90 s.
  let chgT = 0, lastChgNote = 0;
  const chargeNote = (kind, pct) => { if (Date.now() - lastChgNote < 90000) return; lastChgNote = Date.now(); pushNote({ kind, pct }); };
  b.addEventListener('chargingchange', () => {
    show(); clearTimeout(chgT);
    chgT = setTimeout(() => {
      const pct = Math.round(b.level * 100);
      if (b.charging && !wasCharging) { if (b.level >= 0.995) { fullShown = true; chargeNote('full', pct); } else chargeNote('charging', pct); }
      else if (!b.charging && wasCharging && b.level >= 0.995 && !fullShown) { fullShown = true; chargeNote('full', pct); }   // some laptops stop "charging" at 100%
      if (!b.charging && b.level < 0.995) fullShown = false;
      wasCharging = b.charging;
    }, 1500);
  });
  b.addEventListener('levelchange', () => {
    show();
    if (b.charging && b.level >= 0.995 && !fullShown) { fullShown = true; chargeNote('full', 100); }
    if (b.level < 0.97) fullShown = false;
  });
}); else { $('#rb').textContent = ''; }
const kinds = { mic: 'Microphone', cam: 'Camera', loc: 'Location' };
function applyPrivacy(p) {
  if (!p) return;
  Object.keys(kinds).forEach(k => $('#pd-' + k).classList.toggle('on', !!(p[k] && p[k].length)));
}
window.islet.getPrivacy().then(applyPrivacy); window.islet.onPrivacy(applyPrivacy);

/* ================= media ================= */
let media = null, artKey = '', iconFor = '';
let base = { pos: 0, at: 0, playing: false }, guardUntil = 0, drag = null;
const dur = () => media && media.dur > 0 && media.dur < 86400 ? media.dur : 0;
const rebase = (pos, playing) => { base = { pos, at: Date.now(), playing }; };
function localPos() {
  if (!media) return 0;
  const p = base.pos + (base.playing ? (Date.now() - base.at) / 1000 : 0);
  return dur() ? Math.min(p, dur()) : p;
}
let hasArt = false, iconUrl = '';
function paintCover() {
  const c = $('.cover');
  c.classList.toggle('has-art', hasArt);
  c.classList.toggle('big-icon', !hasArt && !!iconUrl);
}
const setArt = url => { hasArt = !!url; $('#art').style.backgroundImage = url ? 'url("' + url + '")' : ''; paintCover(); };
async function setIcon(exe) {                       // the source app's icon, and nothing else, in the corner of the banner
  if (exe === iconFor) return;
  iconFor = exe;
  const url = exe ? await window.islet.icon(exe) : '';
  if (iconFor === exe) { iconUrl = url || ''; $('#appicon').hidden = !url; $('#bigicon').hidden = !url; if (url) { $('#appicon').src = url; $('#bigicon').src = url; } paintCover(); }
}
function paintMedia() {
  const has = !!media, playing = has && base.playing;
  $('#mt').textContent = has ? (media.title || 'Unknown title') : 'Nothing playing';
  $('#ma').textContent = has ? (media.artist || (playing ? 'Playing' : 'Paused')) : 'Play something on your PC';
  ['#prev', '#play', '#next'].forEach(id => $(id).disabled = !has);
  const sh = has && media.shuffle === true, rp = has ? (media.repeat || 'None') : 'None';
  $('#shuf').disabled = !has || !media.canShuffle; $('#shuf').classList.toggle('on', sh); $('#shuf').setAttribute('aria-pressed', sh);
  $('#rep').disabled = !has || !media.canRepeat; $('#rep').classList.toggle('on', rp !== 'None'); $('#rep').setAttribute('aria-pressed', rp !== 'None');
  $('#rep1').style.display = rp === 'Track' ? '' : 'none';
  $('#shuf').title = sh ? 'Shuffle: on' : 'Shuffle: off';
  $('#rep').title = rp === 'Track' ? 'Repeat: this song' : rp === 'List' ? 'Repeat: all' : 'Repeat: off';
  $('#pi').innerHTML = playing ? ic.pause : ic.play;
  $('#play').setAttribute('aria-label', playing ? 'Pause' : 'Play');
  $('#art').classList.toggle('idle', !playing);
  $('#mini').classList.toggle('on', playing);
  n.classList.toggle('has-media', playing && miniShown(cfg));
  $('#rtitle').textContent = has ? (media.title || '') : '';
  checkArtShape(has && media.art ? media.art : '');
  paintKind();
  fitRest();
  $('#rart').style.backgroundImage = has && media.art ? 'url("' + media.art + '")' : '';
  $('#rart').classList.toggle('noart', !(has && media.art));
  $('#w1').classList.toggle('paused', !playing);
  $('#seek').classList.toggle('off', !canSeek());
  $('#seek').classList.toggle('live', has && !dur() && playing);
  tickProgress();
}
function tickProgress() {
  const has = !!media, d = dur(), p = drag ? drag.frac * d : localPos();
  $('#tn').textContent = fmt(has ? p : 0);
  $('#td').textContent = has ? (d ? fmt(d) : 'Live') : fmt(0);
  const pct = d ? Math.min(100, p / d * 100) : 0;
  $('#pb').style.width = pct + '%'; $('#knob').style.left = pct + '%';
}
/* switch source: shown only when two or more apps have media open; the chosen one plays, the others are paused */
const swIcons = new Map();
let swSig = '';
const appName = x => { const p = (x.exe || x.id || '').split(/[\\/!]/).pop().replace(/\.exe$/i, '').replace(/_.*$/, '').split('.').pop(); return p ? p.charAt(0).toUpperCase() + p.slice(1) : 'App'; };
function swIcon(exe, img) {
  if (!exe) return;
  if (swIcons.has(exe)) { if (swIcons.get(exe)) img.src = swIcons.get(exe); return; }
  window.islet.icon(exe).then(u => { swIcons.set(exe, u || ''); if (u) img.src = u; });
}
function paintSessions() {
  const list = media && media.sessions && media.sessions.length > 1 ? media.sessions : [];
  $('#sw').hidden = !list.length; $('#mright').classList.toggle('multi', !!list.length);
  if (!list.length) { $('#swlist').hidden = true; swSig = ''; return; }
  const sig = JSON.stringify(list.map(x => [x.id, x.title, x.playing])) + media.sid;
  if (sig === swSig) return;
  swSig = sig;
  const box = $('#swlist'); box.textContent = '';
  list.forEach(x => {
    const b = document.createElement('button'); b.className = 'swrow'; b.setAttribute('aria-current', x.id === media.sid);
    const img = document.createElement('img'); img.alt = ''; swIcon(x.exe, img);
    const t = document.createElement('span'); t.className = 'st';
    const bt = document.createElement('b'); bt.textContent = x.title || appName(x);
    const sm = document.createElement('small'); sm.textContent = appName(x) + (x.artist ? ' \u00b7 ' + x.artist : '');
    t.append(bt, sm); b.append(img, t);
    if (x.playing) { const d = document.createElement('i'); d.className = 'pd'; b.appendChild(d); }
    b.onclick = e => { e.stopPropagation(); window.islet.media('select', x.id); box.hidden = true; };
    box.appendChild(b);
  });
}
$('#sw').onclick = e => { e.stopPropagation(); const box = $('#swlist'); box.hidden = !box.hidden; if (!box.hidden) swSig = ''; paintSessions(); };
function setMedia(m) {
  const prevKey = media && media.key;
  media = m && !m.none ? m : null;
  if (!media) { base.playing = false; artKey = ''; setArt(''); paintMedia(); setIcon(''); paintSessions(); return; }
  if (media.key !== artKey) { artKey = media.key; setArt(''); }
  if (media.art) setArt(media.art);
  // we keep our own running clock and only jump when the track changed, the user seeked, or the player disagrees by more than 3 seconds
  const guarded = guardUntil > Date.now(), playing = guarded ? base.playing : media.playing;
  if (media.key !== prevKey || Math.abs(media.pos - localPos()) > 3 || (!guarded && base.playing !== media.playing)) rebase(media.pos, playing);
  else base.playing = playing;
  if (modeGuard > Date.now()) { media.shuffle = modeOv.shuffle; media.repeat = modeOv.repeat; }     // right after a click keep what was clicked
  paintMedia(); setIcon(media.exe || ''); paintSessions();
}
let modeGuard = 0, modeOv = { shuffle: false, repeat: 'None' };
window.islet.getMedia().then(setMedia); window.islet.onMedia(setMedia);
setInterval(tickProgress, 250);                       // keeps the bar moving between updates
const guard = () => { guardUntil = Date.now() + 1500; };   // right after a click, ignore an old status from the player

$('#play').onclick = () => {                           // the button reacts at once, the player confirms a moment later
  if (!media) return;
  rebase(localPos(), !base.playing); guard(); paintMedia();
  window.islet.media('toggle');
};
$('#shuf').onclick = () => {
  if (!media || !media.canShuffle) return;
  media.shuffle = !(media.shuffle === true); modeOv = { shuffle: media.shuffle, repeat: media.repeat || 'None' }; modeGuard = Date.now() + 1800;
  paintMedia(); window.islet.media('shuffle');
};
$('#rep').onclick = () => {
  if (!media || !media.canRepeat) return;
  media.repeat = { None: 'List', List: 'Track', Track: 'None' }[media.repeat || 'None'] || 'List';
  modeOv = { shuffle: media.shuffle === true, repeat: media.repeat }; modeGuard = Date.now() + 1800;
  paintMedia(); window.islet.media('repeat');
};
$('#prev').onclick = () => window.islet.media('prev');
$('#next').onclick = () => window.islet.media('next');

/* click or drag the progress bar to jump to a point in the track */
const seekEl = $('#seek');
const canSeek = () => !!media && dur() > 0 && media.canSeek !== false;
const fracOf = e => { const r = seekEl.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); };
seekEl.addEventListener('pointerdown', e => {
  if (!canSeek()) return;
  seekEl.setPointerCapture(e.pointerId); seekEl.classList.add('drag'); drag = { frac: fracOf(e) }; tickProgress();
});
seekEl.addEventListener('pointermove', e => { if (drag) { drag.frac = fracOf(e); tickProgress(); } });
seekEl.addEventListener('pointerup', () => {
  if (!drag) return;
  const sec = drag.frac * dur(); drag = null; seekEl.classList.remove('drag');
  rebase(sec, base.playing); guard(); tickProgress();
  window.islet.media('seek', sec);
});
seekEl.addEventListener('pointercancel', () => { drag = null; seekEl.classList.remove('drag'); });
paintMedia();

/* ================= clipboard ================= */
let csT, clipList = [];
function copied() { const c = $('#cstat'); c.classList.add('on'); clearTimeout(csT); csT = setTimeout(() => c.classList.remove('on'), 1400); }
const svg = d => '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
const PIN = svg('<path d="M12 17v5M9 3h6l-1 6 3 3v2H7v-2l3-3z"/>'), DEL = svg('<path d="M6 6l12 12M18 6L6 18"/>');
function renderClips(list) {
  clipList = list || [];
  const p = $('#clips'); p.innerHTML = '';
  $('#cclear').disabled = !clipList.some(i => !i.pinned);
  if (!clipList.length) { p.innerHTML = '<p>Copy some text and it shows up here.</p>'; return; }
  clipList.forEach(it => {
    const row = document.createElement('div'); row.className = 'crow' + (it.pinned ? ' pinned' : '');
    const t = document.createElement('button'); t.className = 'ctext'; t.textContent = it.text; t.title = it.text;
    t.onclick = () => { window.islet.clipCopy(it.id); copied(); };
    const pin = document.createElement('button'); pin.className = 'cact cpin'; pin.innerHTML = PIN;
    pin.title = it.pinned ? 'Unpin' : 'Pin to the top'; pin.setAttribute('aria-label', pin.title);
    pin.onclick = () => window.islet.clipPin(it.id);
    const del = document.createElement('button'); del.className = 'cact cdel'; del.innerHTML = DEL;
    del.title = 'Delete'; del.setAttribute('aria-label', 'Delete this item');
    del.onclick = () => window.islet.clipDel(it.id);
    row.append(t, pin, del); p.appendChild(row);
  });
}
$('#cclear').onclick = () => window.islet.clipClear();
window.islet.getClips().then(renderClips); window.islet.onClips(renderClips);

/* ================= files: drop in, drag out ================= */
let shelf = [];
const hasFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
const fileIcons = new Map();
function fileIcon(p, img) {
  if (fileIcons.has(p)) { const u = fileIcons.get(p); if (u) img.src = u; else img.style.visibility = 'hidden'; return; }
  window.islet.icon(p).then(u => { fileIcons.set(p, u || ''); if (u) img.src = u; else img.style.visibility = 'hidden'; });
}
function renderShelf() {
  const l = $('#fl'); l.innerHTML = '';
  shelf.forEach(f => {
    const it = document.createElement('div'); it.className = 'fitem'; it.draggable = true; it.title = f.path;
    const img = document.createElement('img'); img.alt = ''; fileIcon(f.path, img);
    const em = document.createElement('em'); em.textContent = f.name; em.onclick = () => window.islet.openFile(f.path);
    const x = document.createElement('button'); x.textContent = '\u00d7'; x.setAttribute('aria-label', 'Remove from the shelf'); x.onclick = () => { shelf = shelf.filter(y => y !== f); renderShelf(); };
    // dragging out: hand the real file to Windows so it can be dropped on the desktop, a folder or another app
    it.addEventListener('dragstart', e => { e.preventDefault(); holdUntil = Date.now() + 10000; window.islet.dragOut(f.path); });
    it.append(img, em, x); l.appendChild(it);
  });
  if (shelf.length) $('#ftxt').textContent = shelf.length + (shelf.length > 1 ? ' files' : ' file') + ' on the shelf';
  else $('#ftxt').innerHTML = 'Drag &amp; drop <span class="dim">files</span>';
  $('#drop').classList.toggle('compact', shelf.length > 0);
  $('#fhint').style.display = shelf.length ? '' : 'none';
}
function addToShelf(list) { (list || []).forEach(f => { if (!shelf.some(y => y.path === f.path)) shelf.push(f); }); renderShelf(); }
$('#pick').onclick = async () => addToShelf(await window.islet.pickFiles());
let dragLeaveT;
['dragenter', 'dragover'].forEach(ev => document.addEventListener(ev, e => {
  if (!hasFiles(e)) return;
  e.preventDefault(); clearTimeout(dragLeaveT); holdUntil = Date.now() + 4000;
  if (n.dataset.s !== 'open' || n.dataset.t !== 'files') openNotch('files');
  $('#drop').classList.add('on');
}));
document.addEventListener('dragleave', e => {
  if (e.relatedTarget) return;
  $('#drop').classList.remove('on'); clearTimeout(dragLeaveT); dragLeaveT = setTimeout(() => { holdUntil = 0; }, 800);
});
document.addEventListener('drop', async e => {
  e.preventDefault(); $('#drop').classList.remove('on');
  if (!hasFiles(e)) return;
  const paths = [...e.dataTransfer.files].map(f => { try { return window.islet.pathFor(f); } catch (err) { return ''; } }).filter(Boolean);
  addToShelf(await window.islet.addFiles(paths));
  holdUntil = Date.now() + 1500;
});
renderShelf();

/* ================= controls ================= */
const fill = el => el.style.setProperty('--p', ((el.value - el.min) / (el.max - el.min) * 100) + '%');
let muted = false, sendT = {}, warn = '';
const send = (cmd, val) => { clearTimeout(sendT[cmd]); sendT[cmd] = setTimeout(() => window.islet.sys(cmd, val), 60); };
$('#vs').oninput = e => { $('#vo').textContent = e.target.value; fill(e.target); send('vol', e.target.value); };
$('#bs').oninput = e => { $('#bo').textContent = e.target.value; fill(e.target); send('bri', e.target.value); };
const tile = k => $('.tile[data-k="' + k + '"]');
function paintTile(k, on, sub) {
  const t = tile(k); if (!t) return;
  t.dataset.on = !!on; t.querySelector('.tmain').setAttribute('aria-pressed', !!on); t.querySelector('small').textContent = sub;
}
function paintMic() { paintTile('mic', !muted, muted ? 'Muted' : 'On'); }
const flip = k => { const on = tile(k).dataset.on !== 'true'; paintTile(k, on, on ? 'On' : 'Off'); window.islet.sys(k, on ? 1 : 0); };
['wifi', 'bt', 'dark', 'night'].forEach(k => { tile(k).querySelector('.tmain').onclick = () => flip(k); });
tile('air').querySelector('.tmain').onclick = () => {
  const on = tile('air').dataset.on !== 'true';
  paintTile('air', on, on ? 'On' : 'Off');
  if (on) { paintTile('wifi', false, 'Off'); paintTile('bt', false, 'Off'); }
  window.islet.sys('air', on ? 1 : 0);
};
tile('mic').querySelector('.tmain').onclick = () => { muted = !muted; paintMic(); window.islet.sys('mic', muted ? 1 : 0); };
function applySys(s) {
  if (s.vol != null) { $('#vs').value = s.vol; $('#vo').textContent = s.vol; }
  if (s.bri != null) { $('#bs').value = s.bri; $('#bo').textContent = s.bri; }
  if (s.mic != null) { muted = !!s.mic; paintMic(); }
  [['wifi'], ['bt'], ['dark'], ['air'], ['night']].forEach(([k]) => {
    if (s[k] != null) paintTile(k, s[k] === 1, s[k] === 1 ? 'On' : 'Off');
    const bad = !!s['err_' + k] && s[k] == null, t = tile(k);
    if (bad) t.setAttribute('disabled-tile', ''); else t.removeAttribute('disabled-tile');
  });
  $('#bs').disabled = !!s.err_bri && s.bri == null;
  $('#brow').style.opacity = $('#bs').disabled ? .4 : 1;
  $('#vs').disabled = !!s.err_vol && s.vol == null;
  const names = { vol: 'volume', bri: 'brightness', mic: 'microphone', wifi: 'Wi-Fi', bt: 'Bluetooth', air: 'Airplane mode', dark: 'Dark Style', night: 'Night Light' };
  const bad = Object.keys(names).filter(k => s['err_' + k] && s[k] == null).map(k => names[k]);
  warn = bad.length ? 'Not available on this PC: ' + bad.join(', ') : '';
  $('#warn').textContent = warn;
  fill($('#vs')); fill($('#bs'));
}
fill($('#vs')); fill($('#bs'));
window.islet.getSys().then(applySys); window.islet.onSys(applySys);

/* Wi-Fi networks and Bluetooth devices, inside the Controls tab */
let subKind = null, wifiSel = null;
function openSub(kind) {
  subKind = kind; wifiSel = null; $('#sub').hidden = false; $('#spass').hidden = true; $('#smsg').textContent = '';
  $('#stitle').textContent = kind === 'wifi' ? 'Wi-Fi networks' : 'Bluetooth devices';
  $('#slist').innerHTML = '<p>Looking...</p>';
  btPaired = []; btNear = []; $('#sfind').hidden = kind !== 'bt';
  window.islet.net(kind === 'wifi' ? 'wifiscan' : 'btscan');
}
async function closeSub() { $('#sub').hidden = true; subKind = null; wifiSel = null; await window.islet.focusable(false); }
$('#sback').onclick = closeSub;
$('#sfind').onclick = () => { $('#smsg').textContent = 'Looking for nearby devices...'; window.islet.net('btnearby'); };
$('#srefresh').onclick = () => { $('#slist').innerHTML = '<p>Looking...</p>'; window.islet.net(subKind === 'wifi' ? 'wifiscan' : 'btscan'); };
$$('[data-sub]').forEach(b => b.onclick = e => { e.stopPropagation(); openSub(b.dataset.sub); });
window.islet.onNet(m => {
  if (m.k === 'netmsg') { $('#smsg').textContent = m.v || ''; return; }
  if (m.k === 'wifilist' && subKind === 'wifi') renderWifi(m.v);
  if (m.k === 'btlist' && subKind === 'bt') { btPaired = m.v; btNear = btNear.filter(x => !btPaired.some(p => p.addr === x.addr)); renderBt(); }
  if (m.k === 'btnearby' && subKind === 'bt') { btNear = m.v; renderBt(); }
});
function srow(name, meta, cur) {
  const r = document.createElement('div'); r.className = 'srow' + (cur ? ' cur' : '');
  const a = document.createElement('span'); a.className = 'sname'; a.textContent = name; a.title = name;
  const b = document.createElement('span'); b.className = 'smeta'; b.textContent = meta;
  r.append(a, b); return r;
}
function renderWifi(list) {
  const box = $('#slist'); box.innerHTML = '';
  if (!list.length) { box.innerHTML = '<p>No networks found. Switch Wi-Fi on first.</p>'; return; }
  list.forEach(n => {
    const r = srow(n.ssid, [n.secured ? 'Secured' : 'Open', n.signal ? n.signal + '%' : ''].filter(Boolean).join(' \u00b7 '), n.connected);
    const b = document.createElement('button'); b.className = 'tbtn';
    if (n.connected) { b.textContent = 'Disconnect'; b.onclick = () => { $('#smsg').textContent = 'Disconnecting...'; window.islet.net('wifidisc'); }; }
    else { b.textContent = 'Connect'; b.onclick = () => joinWifi(n); }
    r.appendChild(b); box.appendChild(r);
  });
}
function joinWifi(n) {
  if (n.secured && !n.saved) {                          // a new secured network needs its password; typing needs keyboard focus for a moment
    wifiSel = n; $('#spass').hidden = false; $('#spw').value = ''; $('#smsg').textContent = 'Password for ' + n.ssid;
    window.islet.focusable(true).then(() => $('#spw').focus());
    return;
  }
  $('#spass').hidden = true; window.islet.net('wificonn', { ssid: n.ssid, auth: n.auth });
}
$('#sjoin').onclick = () => {
  const pass = $('#spw').value;
  if (!wifiSel || !pass) return;
  window.islet.net('wificonn', { ssid: wifiSel.ssid, pass, auth: wifiSel.auth });
  $('#spass').hidden = true; $('#spw').value = ''; wifiSel = null; window.islet.focusable(false);
};
$('#spw').addEventListener('keydown', e => { if (e.key === 'Enter') $('#sjoin').click(); });
function btRow(d, nearby) {
  const row = srow(d.name || 'Unknown device', nearby ? 'Nearby' : (d.connected ? 'Connected' : 'Paired'), d.connected);
  const b = document.createElement('button'); b.className = 'tbtn';
  if (nearby) { b.textContent = 'Pair'; b.onclick = () => { $('#smsg').textContent = 'Pairing...'; window.islet.net('btpair', d.addr); }; }
  else if (d.connected) { b.textContent = 'Disconnect'; b.onclick = () => { $('#smsg').textContent = 'Disconnecting...'; window.islet.net('btdisc', d.addr); }; }
  else { b.textContent = 'Connect'; b.onclick = () => { $('#smsg').textContent = 'Connecting...'; window.islet.net('btconn', d.addr); }; }
  row.appendChild(b); return row;
}
let btPaired = [], btNear = [];
function renderBt() {
  const box = $('#slist'); box.innerHTML = '';
  if (!btPaired.length && !btNear.filter(x => !btPaired.some(p => p.addr === x.addr)).length) { box.innerHTML = '<p>No paired devices found. Switch Bluetooth on, or press Find new.</p>'; return; }
  btPaired.forEach(d => box.appendChild(btRow(d, false)));
  const near = btNear.filter(x => !btPaired.some(p => p.addr === x.addr));
  if (near.length) {
    const h = document.createElement('p'); h.textContent = 'Nearby, not paired yet'; h.className = 'sh'; box.appendChild(h);
    near.forEach(d => box.appendChild(btRow(d, true)));
  }
}

/* ================= applications ================= */
let apps = [], installed = null;
const letter = name => { const d = document.createElement('div'); d.className = 'aph'; d.textContent = (name || '?').trim().charAt(0).toUpperCase(); return d; };
function iconNode(path, name) {
  const img = document.createElement('img'); img.alt = '';
  const ph = letter(name);
  window.islet.icon(path).then(u => { if (u) { img.src = u; ph.replaceWith(img); } });
  return ph;
}
// the picker can hold hundreds of apps: an icon is only fetched when its row scrolls into view
const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { io.unobserve(en.target); if (en.target._load) en.target._load(); } }), { root: $('#plist'), rootMargin: '80px' });
function iconNodeLazy(path, name) {
  const ph = letter(name);
  ph._load = () => window.islet.icon(path).then(u => { if (u) { const img = document.createElement('img'); img.alt = ''; img.src = u; ph.replaceWith(img); } });
  io.observe(ph); return ph;
}
function renderApps() {
  const g = $('#agrid'); g.innerHTML = '';
  apps.forEach(a => {
    const t = document.createElement('div'); t.className = 'atile'; t.setAttribute('role', 'button'); t.tabIndex = 0; t.title = a.name;
    t.onclick = () => window.islet.appsLaunch(a.path);
    t.onkeydown = e => { if (e.key === 'Enter') window.islet.appsLaunch(a.path); };
    const lab = document.createElement('span'); lab.textContent = a.name;
    const rm = document.createElement('button'); rm.className = 'arm'; rm.textContent = '\u00d7'; rm.title = 'Remove this shortcut'; rm.setAttribute('aria-label', 'Remove ' + a.name);
    rm.onclick = async e => { e.stopPropagation(); apps = await window.islet.appsRemove(a.path); renderApps(); };
    t.append(iconNode(a.path, a.name), lab, rm); g.appendChild(t);
  });
  const add = document.createElement('div'); add.className = 'atile add'; add.title = 'Add an application';
  add.setAttribute('role', 'button'); add.tabIndex = 0; add.setAttribute('aria-label', 'Add an application');
  const ph = document.createElement('div'); ph.className = 'aph';
  ph.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
  const lab = document.createElement('span'); lab.textContent = 'Add';
  add.append(ph, lab); add.onclick = openPicker; add.onkeydown = e => { if (e.key === 'Enter') openPicker(); }; g.appendChild(add);
}
async function loadApps() { apps = await window.islet.appsList(); renderApps(); }

async function openPicker() {
  $('#picker').hidden = false; $('#psearch').value = '';
  await window.islet.focusable(true); $('#psearch').focus();       // the notch normally never takes keyboard focus; it does while you type a search
  if (!installed) { $('#plist').innerHTML = '<p>Looking for installed apps...</p>'; installed = await window.islet.appsInstalled(); }
  renderPicker();
}
async function closePicker() { $('#picker').hidden = true; await window.islet.focusable(false); }
function renderPicker() {
  const q = $('#psearch').value.trim().toLowerCase();
  const list = (installed || []).filter(a => !q || a.name.toLowerCase().includes(q));
  const box = $('#plist'); box.innerHTML = '';
  if (!list.length) { box.innerHTML = '<p>' + (installed && installed.length ? 'No app matches that.' : 'No installed apps found here. Use Browse to pick one.') + '</p>'; return; }
  io.disconnect();
  list.forEach(a => {
    const added = apps.some(x => x.path.toLowerCase() === a.path.toLowerCase());
    const r = document.createElement('button'); r.className = 'prow' + (added ? ' added' : '');
    const nm = document.createElement('span'); nm.textContent = a.name + (added ? '  (added)' : '');
    r.append(iconNodeLazy(a.path, a.name), nm);
    if (!added) r.onclick = async () => { apps = await window.islet.appsAdd(a); renderApps(); renderPicker(); };
    box.appendChild(r);
  });
}
$('#psearch').oninput = renderPicker;
$('#pclose').onclick = closePicker;
$('#pbrowse').onclick = async () => { apps = await window.islet.appsBrowse(); renderApps(); renderPicker(); };



/* ================= notifications: battery toasts and the reminder screen =================
   A battery toast is a small, short pill. A reminder expands the notch into its full notification screen.
   Both remember what the notch was doing and go back to it, and they wait in a queue so they never overlap. */
const noteQ = [];
let noteBusy = false, noteT, alertCur = null, alertIv, alertLeft = 0, alertTotal = 1, alertPaused = false, prevS = { s: 'rest', t: 'music' };
const bolt = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg>';
const check = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

function pushNote(note) {
  if (cfg && !note.test && ((note.kind === 'charging' && !cfg.notify.charging) || (note.kind === 'full' && !cfg.notify.full))) return;   // switched off in Settings
  note.born = Date.now();
  if (note.kind === 'reminder') noteQ.splice(noteQ.filter(x => x.kind === 'reminder').length, 0, note);   // reminders first, in order
  else noteQ.push(note);
  runNotes();
}
function runNotes() {
  for (let i = noteQ.length - 1; i >= 0; i--) if (noteQ[i].kind !== 'reminder' && Date.now() - noteQ[i].born > 15000) noteQ.splice(i, 1);   // an old battery toast is no longer news
  if (noteBusy || !noteQ.length) return;
  const i = noteQ.findIndex(x => x.kind === 'reminder' || n.dataset.s === 'rest');   // battery toasts wait while the notch is open
  if (i < 0) return;
  const note = noteQ.splice(i, 1)[0];
  noteBusy = true;
  (note.kind === 'reminder' ? showAlert(note) : showToast(note)).catch(() => { noteBusy = false; });
}
setInterval(runNotes, 500);

async function showToast(note) {
  const full = note.kind === 'full';
  $('#tic').innerHTML = full ? check : bolt;
  $('#tt').textContent = full ? 'Fully charged' : 'Charging';
  $('#tsub').textContent = full ? 'You can unplug the charger' : 'Charger connected';
  $('#tpct').textContent = (note.pct != null ? note.pct : 100) + '%';
  clearTimeout(shrinkT);
  await window.islet.size('toast'); winBig = false;
  n.dataset.s = 'toast';
  noteT = setTimeout(() => {                                  // back to the previous state (the closed notch)
    if (n.dataset.s === 'toast') closeNotch();
    noteBusy = false; setTimeout(runNotes, 700);
  }, (cfg && cfg.notifyMs ? cfg.notifyMs : 3500) + (full ? 1000 : 0));
}

const clockOf = ms => {
  const d = new Date(ms), t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? t : d.toLocaleDateString([], { day: 'numeric', month: 'short' }) + ', ' + t;
};
async function showAlert(note) {
  alertCur = note; prevS = { s: n.dataset.s === 'toast' ? 'rest' : n.dataset.s, t: n.dataset.t };
  const len = note.text.length;
  $('#amsg').firstElementChild.textContent = note.text; $('#amsg').title = note.text;
  $('#atime').textContent = clockOf(note.at);
  clearTimeout(shrinkT); clearTimeout(closeT); clearTimeout(noteT);
  if (prevS.s !== 'open') { await window.islet.size('alert'); winBig = false; }          // small like the battery toast; if the notch is already open the window is already big
  n.dataset.s = 'alert';
  alertTotal = alertLeft = Math.min(30000, Math.max(9000, 6000 + len * 120));       // long enough to read, longer for a longer message
  alertPaused = inside;
  $('#abarf').style.width = '100%';
  clearInterval(alertIv);
  alertIv = setInterval(() => {
    if (!alertPaused) alertLeft -= 100;
    $('#abarf').style.width = Math.max(0, alertLeft / alertTotal * 100) + '%';
    if (alertLeft <= 0) endAlert(false);
  }, 100);
}
function endAlert(snooze) {
  if (!alertCur) return;
  clearInterval(alertIv);
  const note = alertCur; alertCur = null;
  if (snooze) window.islet.remAdd({ text: note.text, at: Date.now() + 5 * 60000 });
  if (prevS.s === 'open') { winBig = true; n.dataset.s = 'open'; }                // it was open: stay open (it closes by itself if the cursor is away)
  else closeNotch();                                           // it was closed: shrink back smoothly
  if (note.wasHidden && !noteQ.some(x => x.kind === 'reminder')) setTimeout(() => window.islet.hide(), 800);
  noteBusy = false; setTimeout(runNotes, 800);
}
$('#adone').onclick = () => endAlert(false);
$('#asnooze').onclick = () => endAlert(true);
window.islet.onReminder(r => pushNote({ kind: 'reminder', text: r.text, at: r.at, wasHidden: r.wasHidden }));
window.islet.onNoteTest(k => {
  if (k === 'reminder') pushNote({ kind: 'reminder', text: 'Team stand-up starts in 5 minutes', at: Date.now() });
  else pushNote({ kind: k, pct: k === 'full' ? 100 : 63, test: true });
});

/* ================= reminders tab: calendar, new reminder, upcoming list ================= */
let remChip = 0, remItems = [], remDate = new Date(), calY = 0, calM = 0, remView = 'new', remFocus = false;
const pad2 = v => String(v).padStart(2, '0');
const hhmm = ms => { const d = new Date(ms); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
const dayStart = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

// the notch normally never takes keyboard focus; it does while you type in the reminder fields
async function grabKeys() { if (remFocus) return; remFocus = true; await window.islet.focusable(true); }
function releaseKeys() { if (!remFocus) return; remFocus = false; window.islet.focusable(false); }
['#rtext', '#rtime'].forEach(id => {
  $(id).addEventListener('pointerdown', async e => { if (!remFocus) { e.preventDefault(); await grabKeys(); e.target.focus(); } });
  $(id).addEventListener('focus', grabKeys);
});
window.addEventListener('blur', releaseKeys);

function renderCal() {
  const today = dayStart(new Date()), first = new Date(calY, calM, 1);
  $('#cmonth').textContent = first.toLocaleDateString([], { month: 'long', year: 'numeric' });
  $('#cprev').disabled = calY === today.getFullYear() && calM <= today.getMonth();      // nothing can be set in the past
  const g = $('#cgrid'); g.innerHTML = '';
  const lead = (first.getDay() + 6) % 7, days = new Date(calY, calM + 1, 0).getDate();
  for (let i = 0; i < lead; i++) g.appendChild(document.createElement('i'));
  for (let d = 1; d <= days; d++) {
    const day = new Date(calY, calM, d), b = document.createElement('button');
    b.className = 'cd'; b.textContent = d; b.disabled = day < today;
    if (sameDay(day, today)) b.classList.add('today');
    if (sameDay(day, remDate)) b.classList.add('sel');
    if (remItems.some(x => sameDay(new Date(x.at), day))) b.classList.add('has');        // a dot marks days that already have a reminder
    b.onclick = () => { remDate = day; remChip = 0; paintDate(); renderCal(); };
    g.appendChild(b);
  }
}
function paintDate() {
  const d = remDate, t = sameDay(d, new Date()) ? 'Today, ' : '';
  $('#rdate').textContent = t + d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
}
function setRemView(v) {
  remView = v;
  $('#rform').hidden = v !== 'new'; $('#rlist').hidden = v !== 'list';
  $('#rtn').classList.toggle('on', v === 'new'); $('#rtl').classList.toggle('on', v === 'list');
  if (v !== 'new') releaseKeys();
}
function dayName(ms) {
  const d = new Date(ms), t = new Date();
  if (sameDay(d, t)) return 'Today';
  if (sameDay(d, new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1))) return 'Tomorrow';
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}
function renderRem(list) {
  remItems = list;
  $('#rcnt').textContent = list.length; $('#rcnt').hidden = !list.length;
  const box = $('#rlist'); box.innerHTML = '';
  if (!list.length) { box.innerHTML = '<p>No reminders yet.<br>Pick a day and add one.</p>'; renderCal(); return; }
  list.forEach(x => {
    const row = document.createElement('div'); row.className = 'rrow';
    const tm = document.createElement('div'); tm.className = 'rt';
    const b = document.createElement('b'); b.textContent = new Date(x.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const s = document.createElement('small'); s.textContent = dayName(x.at);
    tm.append(b, s);
    const tx = document.createElement('div'); tx.className = 'rx'; tx.textContent = x.text; tx.title = x.text;
    const del = document.createElement('button'); del.textContent = '\u00d7'; del.setAttribute('aria-label', 'Delete this reminder'); del.title = 'Delete';
    del.onclick = async () => renderRem(await window.islet.remDel(x.id));
    row.append(tm, tx, del); box.appendChild(row);
  });
  renderCal();
}
async function enterRem() {
  const t = Date.now() + 10 * 60000;
  if (!remChip && !$('#rtext').value) {                       // a fresh form starts on today, ten minutes ahead
    remDate = dayStart(t); calY = remDate.getFullYear(); calM = remDate.getMonth(); $('#rtime').value = hhmm(t);
  }
  paintDate(); renderCal(); setRemView(remView);
  renderRem(await window.islet.remList());
}
async function addRemind() {
  const text = $('#rtext').value.trim();
  if (!text) { $('#rmsg').textContent = 'Type what to remind you about.'; $('#rtext').focus(); return; }
  const v = $('#rtime').value;
  if (!/^\d\d:\d\d$/.test(v)) { $('#rmsg').textContent = 'Pick a time.'; return; }
  const d = new Date(remDate); d.setHours(+v.slice(0, 2), +v.slice(3), 0, 0);
  let at = d.getTime();
  if (remChip && hhmm(remChip) === v && sameDay(new Date(remChip), remDate)) at = remChip;   // a quick button keeps its exact moment
  if (at <= Date.now()) { $('#rmsg').textContent = 'That time has already passed.'; return; }
  renderRem(await window.islet.remAdd({ text, at }));
  $('#rtext').value = ''; remChip = 0;
  $('#rmsg').textContent = 'Set for ' + dayName(at) + ', ' + new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
$('#radd').onclick = addRemind;
$('#rtext').addEventListener('keydown', e => { if (e.key === 'Enter') addRemind(); });
$('#rtime').addEventListener('input', () => { remChip = 0; $('#rmsg').textContent = ''; });
$('#cprev').onclick = () => { calM--; if (calM < 0) { calM = 11; calY--; } renderCal(); };
$('#cnext').onclick = () => { calM++; if (calM > 11) { calM = 0; calY++; } renderCal(); };
$('#rtn').onclick = () => setRemView('new');
$('#rtl').onclick = () => setRemView('list');
$$('.rform [data-m]').forEach(b => b.onclick = () => {
  remChip = Date.now() + (+b.dataset.m) * 60000; remDate = dayStart(remChip); calY = remDate.getFullYear(); calM = remDate.getMonth();
  $('#rtime').value = hhmm(remChip); paintDate(); renderCal();
});
window.islet.remList().then(l => { remItems = l; $('#rcnt').textContent = l.length; $('#rcnt').hidden = !l.length; });


/* ================= customization: the Settings window changes these live ================= */
const TAB_ORDER = ['music', 'clip', 'rem', 'files', 'ctrl', 'apps', 'ai'];
/* Music or video: the symbol next to the title follows what is playing.
   Windows says it for most players (Spotify, Movies & TV...). Browsers say "music" for everything, so a wide 16:9 picture
   (a video thumbnail), a video player's name or a video file name in the title also count as video. */
function mediaKind(m) {
  if (!m) return 'music';
  const t = String(m.type || '').toLowerCase();
  if (t === 'video') return 'video';
  if (t === 'music' && !artWide && !VIDEO_TITLE.test(m.title || '')) return 'music';
  if (artWide || VIDEO_APP.test(String(m.exe || m.app || '')) || VIDEO_TITLE.test(m.title || '')) return 'video';
  return 'music';
}
function paintKind() {
  const k = mediaKind(media);
  if (k === shownKind) return;
  shownKind = k;
  const svg = document.querySelector('#rart svg'); if (svg) svg.innerHTML = KIND_SVG[k];
  $('#rart').dataset.kind = k;
}
function checkArtShape(src) {
  if (!src) { artWide = false; artShapeKey = ''; return; }
  const key = src.length + src.slice(-48);
  if (key === artShapeKey) return;
  artShapeKey = key;
  const im = new Image();
  im.onload = () => { const wide = im.naturalHeight > 0 && im.naturalWidth / im.naturalHeight > 1.4; if (wide !== artWide) { artWide = wide; paintKind(); } };
  im.src = src;
}

/* The closed notch is as wide as what it shows, exactly like the preview in Settings, so the gap at both ends stays the same
   whatever is playing. A long song title is cut with "..." (96px at most) so the notch never grows too wide. */
function fitRest() {
  const bar = document.querySelector('.Lr');
  if (!bar) return;
  let w = 0;
  [...bar.children].forEach(c => {
    const cs = getComputedStyle(c);
    if (cs.display === 'none') return;
    const cw = c.id === 'mini' ? (c.classList.contains('on') ? Math.min(parseFloat(cs.maxWidth) || 160, c.scrollWidth) : 0) : c.getBoundingClientRect().width;
    w += cw + (cw ? (parseFloat(cs.marginLeft) || 0) + (parseFloat(cs.marginRight) || 0) : 0);
  });
  const pc = getComputedStyle(bar);
  const target = Math.max(150, Math.min(340, Math.ceil(w + (parseFloat(pc.paddingLeft) || 0) + (parseFloat(pc.paddingRight) || 0))));
  if (!lastRestW || Math.abs(target - lastRestW) >= 3) { lastRestW = target; n.style.setProperty('--rw', target + 'px'); window.islet.restWidth(target); }
}
function applySettings(s) {
  cfg = s;
  const root = document.documentElement;
  Object.entries(window.ISLET_THEME.themeVars(s)).forEach(([k, v]) => root.style.setProperty(k, v));
  n.classList.toggle('no-time', !s.rest.time);
  n.classList.toggle('no-batt', !s.rest.battery);
  n.classList.toggle('no-dots', !s.rest.dots);
  n.classList.toggle('no-wave', !s.rest.wave);
  n.classList.toggle('no-micon', s.rest.icon === false);
  n.classList.toggle('no-mtitle', s.rest.title === false);
  n.classList.toggle('no-mini', !miniShown(s));
  const tabsEl = $('.tabs');                                    // the order chosen in Settings
  (s.order || TAB_ORDER).forEach(k => { const b = tabsEl.querySelector('[data-tab="' + k + '"]'); if (b) tabsEl.appendChild(b); });
  $$('.tabs button').forEach(b => { b.hidden = s.tabs[b.dataset.tab] === false; });
  const cur = $('.tabs button[data-tab="' + n.dataset.t + '"]');
  paintMedia();                                                 // the wide closed notch depends on the 'audio bars' switch
  if (cur && cur.hidden) { const first = (s.order || TAB_ORDER).find(k => s.tabs[k]); if (first) setTab(first); }
}
$('#cfg').onclick = () => window.islet.openSettings();
window.islet.getSettings().then(applySettings);
window.islet.onSettings(applySettings);

/* the Settings window's test buttons */
window.islet.onTest(kind => {
  if (kind === 'note') pushNote({ kind: 'charging', pct: 63, test: true });
  else { holdUntil = Date.now() + 2200; openNotch(); }
});


/* ================= assistant tab ================= */
// The chat lives only in memory: it is gone when Aether quits. The AI service is reached from the main process.
let aiSt = { hasKey: false, ready: false, name: 'Coral' };
const aiHist = [];                       // [{role: 'user' | 'assistant', content}]
let aiBusy = false, aiSeq = 0, aiCur = null, aiRaf = 0;
const AI_SENDI = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
const AI_STOPI = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="3"/></svg>';

// plain text in, safe DOM out: ``` blocks, `code` and **bold** (nothing is ever inserted as HTML)
function aiRender(el, text) {
  el.textContent = '';
  const inline = (host, s) => s.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/).forEach(t => {
    if (!t) return;
    if (t[0] === '`' && t.length > 2) { const c = document.createElement('code'); c.textContent = t.slice(1, -1); host.appendChild(c); }
    else if (t.startsWith('**') && t.length > 4) { const b = document.createElement('b'); b.textContent = t.slice(2, -2); host.appendChild(b); }
    else host.appendChild(document.createTextNode(t));
  });
  text.split('```').forEach((part, i, arr) => {
    if (i % 2) { const pre = document.createElement('pre'); pre.textContent = part.replace(/^[\w+#.-]*\n/, '').replace(/\n$/, ''); el.appendChild(pre); }
    else { let t = part; if (i > 0) t = t.replace(/^\n+/, ''); if (i < arr.length - 1) t = t.replace(/\n+$/, ''); inline(el, t); }
  });
}
const aiBottom = () => { const b = $('#aimsgs'); b.scrollTop = b.scrollHeight; };
function aiAdd(kind, text) {
  $('#aimsgs .aiempty') && $('#aimsgs .aiempty').remove();
  const el = document.createElement('div'); el.className = 'aim ' + kind;
  if (text) { if (kind === 'a') aiRender(el, text); else el.textContent = text; }
  $('#aimsgs').appendChild(el); aiBottom(); return el;
}
function aiEmpty() {
  const box = $('#aimsgs'); box.textContent = '';
  const w = document.createElement('div'); w.className = 'aiempty';
  const t = document.createElement('b'); t.textContent = 'Hi, I\u2019m ' + aiSt.name;
  const chips = document.createElement('div'); chips.className = 'aichips';
  ['Who are you?', 'How do I change the colour?', 'What can Aether do?'].forEach(q => {
    const c = document.createElement('button'); c.className = 'chip'; c.textContent = q; c.onclick = () => aiSendText(q); chips.appendChild(c);
  });
  w.append(t, chips); box.appendChild(w);
}
function aiPaintBtn() {
  const b = $('#aisend');
  b.innerHTML = aiBusy ? AI_STOPI : AI_SENDI; b.title = aiBusy ? 'Stop' : 'Send'; b.setAttribute('aria-label', b.title);
}
async function aiRefresh() {
  const s = await window.islet.aiState(); if (!s) return;
  const renamed = s.name !== aiSt.name;
  aiSt = s;
  $('#aisetup').hidden = s.ready; $('#aichat').hidden = !s.ready;
  $('#aisetupT').textContent = s.hasKey ? 'Almost there' : 'Wake up ' + s.name;
  $('#aisetupD').textContent = s.hasKey ? 'Finish choosing the AI service and model in Settings.' : 'Add your API key in Settings to start chatting.';
  $('#aitext').placeholder = 'Ask ' + s.name + '...';
  if (!aiHist.length && !aiBusy && (renamed || !$('#aimsgs').children.length)) aiEmpty();
  fitNotch();
}
function enterAi() { aiRefresh(); }

function aiGrow() { const t = $('#aitext'); t.style.height = '32px'; t.style.height = Math.min(64, t.scrollHeight) + 'px'; }
function aiSendText(text) {
  text = String(text || '').trim();
  if (!text || aiBusy || !aiSt.ready) return;
  $('#aitext').value = ''; aiGrow();
  aiHist.push({ role: 'user', content: text }); aiAdd('u', text);
  const el = aiAdd('a wait', ''); el.innerHTML = '<i></i><i></i><i></i>';
  const id = ++aiSeq; aiCur = { id, el, text: '' }; aiBusy = true; aiPaintBtn();
  window.islet.aiSend({ id, messages: aiHist.slice() });
}
function aiFinish(keepText) {
  const c = aiCur; aiCur = null; aiBusy = false; aiPaintBtn();
  if (c && keepText && c.text.trim()) aiHist.push({ role: 'assistant', content: c.text });
}
window.islet.onAiToken(({ id, t }) => {
  if (!aiCur || aiCur.id !== id) return;
  if (aiCur.el.classList.contains('wait')) { aiCur.el.classList.remove('wait'); aiCur.el.textContent = ''; }
  aiCur.text += t;
  if (!aiRaf) aiRaf = requestAnimationFrame(() => { aiRaf = 0; if (aiCur) { aiRender(aiCur.el, aiCur.text); aiBottom(); } });
});
window.islet.onAiDone(({ id }) => {
  if (!aiCur || aiCur.id !== id) return;
  aiRender(aiCur.el, aiCur.text); aiBottom(); aiFinish(true);
});
window.islet.onAiError(({ id, message, code }) => {
  if (!aiCur || aiCur.id !== id) return;
  const c = aiCur;
  if (code === 'abort') {                                    // stopped by the user: keep what was already written
    if (c.text.trim()) { aiRender(c.el, c.text); aiFinish(true); } else { c.el.remove(); aiHist.pop(); aiFinish(false); }
    return;
  }
  c.el.className = 'aim err'; c.el.textContent = message;
  const last = aiHist.pop();                                 // the failed question goes back into the box, ready to retry
  if (last && last.role === 'user' && !$('#aitext').value) { $('#aitext').value = last.content; aiGrow(); }
  aiFinish(false); aiBottom();
  if (code === 'nokey' || code === 'auth') aiRefresh();
});
window.islet.onAiChanged(() => aiRefresh());

$('#aisend').onclick = () => { if (aiBusy) window.islet.aiStop(); else aiSendText($('#aitext').value); };
$('#ainew').onclick = () => {
  if (aiBusy) window.islet.aiStop();
  aiHist.length = 0; aiCur = null; aiBusy = false; aiPaintBtn(); aiEmpty();
};
$('#aitext').addEventListener('input', aiGrow);
$('#aitext').addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); aiSendText($('#aitext').value); }
  else if (e.key === 'Escape' && aiBusy) { e.preventDefault(); window.islet.aiStop(); }
});
// the notch normally never takes keyboard focus; it does while you type here (same as the reminder fields)
$('#aitext').addEventListener('pointerdown', async e => { if (!remFocus) { e.preventDefault(); await grabKeys(); e.target.focus(); } });
$('#aitext').addEventListener('focus', grabKeys);
$('#aiopen').onclick = () => window.islet.openSettings('assistant');
aiPaintBtn(); aiRefresh();

/* keep the closed notch's width in step with its content (song changes, battery digits, indicators switched on or off, fonts loading) */
let restRaf = 0;
{
  const bar = document.querySelector('.Lr'), ro = new ResizeObserver(() => { cancelAnimationFrame(restRaf); restRaf = requestAnimationFrame(fitRest); });
  [...bar.children].forEach(c => ro.observe(c));
  ro.observe(document.getElementById('rtitle'));
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitRest);
fitRest();
