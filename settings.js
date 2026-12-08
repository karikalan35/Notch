const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const T = window.ISLET_THEME;
let S = null;

/* ---------- small helpers ---------- */
const ICON = {
  palette: '<circle cx="13.5" cy="6.5" r=".6"/><circle cx="17.5" cy="10.5" r=".6"/><circle cx="8.5" cy="7.5" r=".6"/><circle cx="6.5" cy="12.5" r=".6"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1a1.6 1.6 0 011.7-1.7H16c3 0 5.6-2.5 5.6-5.6C21.9 6 17.5 2 12 2z"/>',
  motion: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.2 9.4v5.2l4.4-2.6z"/>',
  text: '<path d="M4 7V5h16v2M12 5v14M9 19h6"/>',
  sparkle: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2L20 3M16 7l3 3M14 9l2 2"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  bell: '<path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
  reset: '<path d="M1 4v6h6"/><path d="M3.5 15a9 9 0 102.1-9.4L1 10"/>',
  down: '<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  up: '<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  play: '<path d="M7 4v16l13-8z"/>',
  layers: '<path d="M12 2l10 5-10 5L2 7zM2 17l10 5 10-5M2 12l10 5 10-5"/>',
  corner: '<path d="M4 20V10a6 6 0 016-6h10"/>',
  bolt: '<path d="M13 2L3 14h9l-1 8 10-12h-9z"/>',
  battery: '<rect x="1" y="6" width="18" height="12" rx="2"/><path d="M23 13v-2"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  wave: '<path d="M4 10v4M8 6v12M12 3v18M16 8v8M20 10v4"/>',
  clip: '<path d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  folder: '<path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  apps: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  keyboard: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M7 15h10"/>',
  power: '<path d="M18.4 6.6a9 9 0 11-12.8 0M12 2v10"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  grip: '<circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>'
};
const ic = (k, extra) => '<svg class="i" viewBox="0 0 24 24"' + (extra || '') + '>' + ICON[k] + '</svg>';
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fillRange = el => el.style.setProperty('--p', ((el.value - el.min) / (el.max - el.min) * 100) + '%');
const patch = p => window.cfg.set(p);
const later = (() => { const t = {}; return (k, fn) => { clearTimeout(t[k]); t[k] = setTimeout(fn, 30); }; })();
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); }

const toggle = (id, label) => '<label class="tg"><input type="checkbox" role="switch" id="' + id + '" aria-label="' + esc(label) + '"><span></span></label>';
const trow = (id, title, desc) => '<div class="row"><div class="l"><b>' + title + '</b><p>' + desc + '</p></div>' + toggle(id, title) + '</div>';
const slider = (id, min, max, step) => '<input type="range" id="' + id + '" min="' + min + '" max="' + max + '"' + (step ? ' step="' + step + '"' : '') + '>';
const head = (title, desc, actions, pill) => '<div class="ph"><div class="phr"><h2>' + title + (pill ? '<span class="pill"><i></i>' + pill + '</span>' : '') + '</h2><div class="acts">' + (actions || '') + '</div></div><p>' + desc + '</p></div>';
const card = (icon, title, desc, body) => '<div class="card"><div class="ch"><div><h3>' + ic(icon) + title + '</h3><p>' + desc + '</p></div></div>' + body + '</div>';

const TABS = [
  ['music', 'Media & Now Playing', 'Cover, title, progress and play, pause, skip.', 'wave'],
  ['clip', 'Clipboard History', 'Recent copies, pins and clear all.', 'clip'],
  ['rem', 'Reminders & Calendar', 'Reminders by date and time.', 'cal'],
  ['files', 'Quick Files & Dropzone', 'Drop files in, drag them back out.', 'folder'],
  ['ctrl', 'Hardware & System Controls', 'Volume, brightness, Wi-Fi, Bluetooth and more.', 'sliders'],
  ['apps', 'App Shortcuts & Launcher', 'Your pinned apps, one click to open.', 'apps'],
  ['ai', 'Aether Assistant', 'Chat with your AI assistant (needs an API key).', 'sparkle']
];
const REST = [['time', 'Real-time clock', 'The time on the left.', 'clock'], ['battery', 'Battery & charging', 'The battery level on the right.', 'battery'], ['dots', 'Privacy sensor dots', 'Orange, green and blue dots when an app uses the microphone, camera or location.', 'shield'], ['wave', 'Live audio bars', 'The moving bars while something plays.', 'wave'], ['icon', 'Media icon', 'A music note for songs and a video symbol for videos.', 'film'], ['title', 'Media title', 'The name of the song or video that is playing.', 'text']];

const DEF = {
  look: { surface: 'black', custom: '#1a1a22', alpha: 0.8, accent: '#ff7a45', autoAccent: false, corners: 50, rim: 30, shadow: 'subtle' },
  motion: { motion: 'spring', speed: 100, stagger: true, reduce: false },
  pos: { offsetX: 0, offsetY: 0 }
};

/* ---------- pages ---------- */
const PAGES = [
  ['look', 'Appearance', 'palette', () =>
    head('Appearance', 'Customize the notch material, colour and corner geometry.', '<button class="btn" id="lookDef">' + ic('reset') + 'Defaults</button><button class="btn pri" id="exp1">' + ic('down') + 'Export preset</button>', 'Live preview synchronized') +
    card('layers', 'Surface material & tone', 'Pick the colour of the notch.', '<div class="grid4" id="surf"></div>' +
      '<div class="row" id="rowCustom" hidden><div class="l"><b>Custom tint</b><p>Text turns dark or light to stay readable.</p></div><input type="color" id="customC" aria-label="Custom colour" style="width:44px;height:30px;border:1px solid var(--line);border-radius:8px;background:var(--well);padding:0;cursor:pointer"></div>' +
      '<div class="row" id="rowAlpha" hidden><div class="l"><b>Translucency</b><p>How solid the Liquid Translucent surface is.</p></div><div class="ctlr">' + slider('alpha', 30, 100) + '<span class="val" id="alphav"></span></div></div>') +
    card('palette', 'Accent tone', 'Colours status indicators, audio bars, progress and badges.',
      '<div class="accs" id="accs"></div>' + trow('autoAccent', 'Match my wallpaper', 'Picks an accent from your desktop wallpaper and keeps it updated.')) +
    card('corner', 'Geometry & curvature', 'Corner shape, rim light and depth.',
      '<div class="row first stack"><div class="phr"><div class="l"><b>Corner curvature</b><p>How round the bottom corners are, from square to fully round.</p></div><span class="val" id="cornersv"></span></div><div class="srow"><small>0px</small>' + slider('corners', 0, 100) + '<small>34px</small></div></div>' +
      '<div class="row stack"><div class="phr"><div class="l"><b>Bezel edge radiance</b><p>The thin lit edge around the notch.</p></div><span class="val" id="rimv"></span></div><div class="srow"><small>Flat</small>' + slider('rim', 0, 100) + '<small>Specular</small></div></div>' +
      '<div class="row"><div class="l"><b>Depth & shadow</b><p>The shadow under the notch on your desktop.</p></div><div class="seg" id="shadowSeg"></div></div>')],
  ['motion', 'Motion', 'motion', () =>
    head('Motion & physics', 'How the notch grows, shrinks and reveals its content.', '<button class="btn" id="motDef">' + ic('reset') + 'Reset defaults</button><button class="btn pri" id="testAnim">' + ic('play') + 'Test animation</button>') +
    card('motion', 'Curve profiles', 'The movement used when the notch expands and collapses.', '<div class="grid2" id="profiles"></div>') +
    card('sliders', 'Timing', 'Make every animation slower or faster.',
      '<div class="row first stack"><div class="phr"><div class="l"><b>Playback velocity</b><p>Global speed multiplier.</p></div><span class="val" id="speedv"></span></div><div class="srow"><small>0.5\u00d7</small>' + slider('speed', 50, 250, 5) + '<small>2.5\u00d7</small></div></div>') +
    card('layers', 'Choreography', 'How the content appears inside the notch.',
      trow('stagger', 'Staggered content reveal', 'Waits for the notch to finish growing before its content fades in.') + trow('reduce', 'Reduced motion', 'Replaces the movement with a quick cross-fade.'))],
  ['pos', 'Notch & Position', 'monitor', () =>
    head('Notch & position', 'Size, placement and what the closed notch shows.', '<button class="btn" id="posDef">' + ic('reset') + 'Auto-centre</button>') +
    card('monitor', 'Scale & geometry', 'Size and exact position on your screen.',
      '<div class="row first stack"><div class="phr"><div class="l"><b>Size</b><p>The whole notch, closed and open.</p></div><span class="val" id="scalev"></span></div><div class="srow"><small>70%</small>' + slider('scale', 70, 110, 5) + '<small>110%</small></div><div><span class="seg" id="scaleSeg"></span></div></div>' +
      '<div class="row"><div class="l"><b>Vertical offset</b><p>0px is flush with the top of the screen.</p></div><div class="step"><button id="yMinus" aria-label="Move up">\u2212</button><output id="yv"></output><button id="yPlus" aria-label="Move down">+</button></div></div>' +
      '<div class="row"><div class="l"><b>Horizontal offset</b><p>0px is centred.</p></div><div class="step"><button id="xMinus" aria-label="Move left">\u2212</button><output id="xv"></output><button id="xPlus" aria-label="Move right">+</button></div></div>') +
    card('layers', 'Window layering', 'How the notch sits among your windows.', trow('onTop', 'Always on top', 'Floats above other windows, the taskbar and full-screen windows. Same as the pin button.')) +
    card('clock', 'Closed notch indicators', 'What shows while the notch is closed.', REST.map(r => trow('rest-' + r[0], r[1], r[2])).join(''))],
  ['tabs', 'Tabs & Modules', 'grid', () =>
    head('Tabs & modules', 'Choose which tabs appear and drag to change their order.', '<button class="btn" id="ordDef">' + ic('reset') + 'Reset order</button>') +
    card('grid', 'Modules', 'At least one stays on. If you hide the tab you are on, the notch moves to the next one.', '<div id="mods"></div>')],
  ['notify', 'Notifications', 'bell', () =>
    head('Notifications', 'The small pills that drop out of the notch.', '<button class="btn pri" id="testNote">' + ic('play') + 'Test notification pill</button>') +
    card('bolt', 'Hardware & power alerts', 'Shown with the battery level.', trow('note-charging', 'Charger connected', 'A pill when you plug in.') + trow('note-full', 'Battery full (100%)', 'A pill when charging reaches 100%.')) +
    card('clock', 'Display duration', 'How long a pill stays before it folds back into the notch.',
      '<div class="row first"><div class="l"><b>Notification display duration</b><p>Quick, standard or persistent.</p></div><div class="seg" id="durSeg"></div></div>') +
    card('cal', 'Reminders', 'Reminders you set always show their full screen when they are due, with snooze and dismiss.', '<p class="hint" style="margin:0">Set them from the bell button in the notch.</p>')],
  ['general', 'General', 'gear', () =>
    head('General preferences', 'Shortcuts, startup and your saved data.', '<button class="btn" id="exp2">' + ic('down') + 'Export JSON</button><button class="btn" id="imp">' + ic('up') + 'Import profile</button>') +
    card('keyboard', 'Global shortcuts', 'Work from any app.', '<div class="keyrow"><div><b>Show or hide the notch</b><p>Hides it completely until you press it again.</p></div><span class="kbd">Ctrl + Alt + N</span></div><div class="keyrow"><div><b>More options</b><p>Settings, always on top, size and quit.</p></div><span class="kbd">Tray icon, right-click</span></div>') +
    card('power', 'Startup', 'When Aether starts.', trow('startup', 'Launch at login', 'Starts quietly when you sign in to Windows.')) +
    card('reset', 'Reset', 'Bring everything back to how it came.', '<div class="row first"><div class="l"><b>Factory reset</b><p>Colours, motion, size, position, tabs and notifications.</p></div><button class="btn red" id="reset">' + ic('reset') + 'Reset to defaults</button></div>') +
    '<div class="about"><img src="assets/logo.png" alt=""><span class="mono" id="aboutTxt">Aether</span></div>']
];

/* ---------- build ---------- */
$('#nav').innerHTML = PAGES.map((p, i) => '<button class="nav" data-page="' + p[0] + '"' + (i ? '' : ' aria-current="page"') + '>' + ic(p[2]) + '<span>' + p[1] + '</span></button>').join('');
$('#pages').innerHTML = PAGES.map((p, i) => '<section class="page" data-page="' + p[0] + '"' + (i ? ' hidden' : '') + '>' + p[3]() + '</section>').join('');
$$('.nav').forEach(b => b.onclick = () => {
  $$('.nav').forEach(x => { if (x === b) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
  $$('.page').forEach(p => p.hidden = p.dataset.page !== b.dataset.page);
  $('.scroll').scrollTop = 0;
});

function radioGroup(host, name, items, onPick, build) {
  items.forEach(([v, ...rest]) => {
    const lb = document.createElement('label'); lb.className = build.cls || '';
    lb.innerHTML = '<input type="radio" name="' + name + '" value="' + v + '"' + (build.aria ? ' aria-label="' + esc(build.aria(v, rest)) + '"' : '') + '>' + build.html(v, rest);
    lb.querySelector('input').onchange = () => onPick(v);
    $(host).appendChild(lb);
  });
}
const surfBox = k => {
  if (k === 'translucent') return 'background:linear-gradient(135deg,rgba(255,255,255,.18),rgba(255,255,255,.04)),repeating-conic-gradient(#3a3d46 0 25%,#262930 0 50%) 0 0/10px 10px';
  if (k === 'custom') return 'background:conic-gradient(from 90deg,#ff5c5c,#ffcc33,#35d0a0,#4f9bff,#c9a7ff,#ff5c5c)';
  return 'background:' + T.SURFACES[k].bg + ';' + (k === 'rose' || k === 'lavender' || k === 'peach' ? 'box-shadow:inset 0 0 18px rgba(255,255,255,.06)' : '');
};
radioGroup('#surf', 'surface', Object.keys(T.SURFACES).map(k => [k]), v => patch({ surface: v }), {
  cls: 'surf', aria: v => T.SURFACES[v].name,
  html: v => '<div><div class="box" style="' + surfBox(v) + '"></div><b>' + esc(T.SURFACES[v].name) + '</b><small>' + esc(T.SURFACES[v].sub) + '</small></div>'
});
$('#accs').innerHTML = T.ACCENTS.map(a => '<label class="sw"><input type="radio" name="acc" value="' + a.hex + '" aria-label="' + a.name + '"><span style="background:' + a.hex + '">' + ic('check') + '</span><small>' + a.name + '</small></label>').join('') +
  '<label class="sw cust"><input type="color" id="accC" aria-label="Custom accent colour"><span>' + ic('check') + '</span><small>Custom</small></label>';
$$('input[name=acc]').forEach(i => i.onchange = () => patch({ accent: i.value, autoAccent: false }));
$('#accC').oninput = e => later('accC', () => patch({ accent: e.target.value, autoAccent: false }));
radioGroup('#shadowSeg', 'shadow', Object.keys(T.SHADOWS).map(k => [k, T.SHADOWS[k].name]), v => patch({ shadow: v }), { html: (v, r) => '<span>' + r[0] + '</span>' });
radioGroup('#profiles', 'motion', Object.keys(T.MOTION).map(k => [k]), v => patch({ motion: v }), {
  cls: 'prof', aria: v => T.MOTION[v].name,
  html: v => '<div><div class="t"><b>' + T.MOTION[v].name + '</b><span class="badge">Active</span></div><p>' + T.MOTION[v].desc + '</p><small class="mono" data-ms="' + v + '"></small></div>'
});
radioGroup('#durSeg', 'dur', [[2000, 'Quick 2.0s'], [3500, 'Standard 3.5s'], [6000, 'Persistent 6.0s']], v => patch({ notifyMs: +v }), { html: (v, r) => '<span>' + r[0] + '</span>' });
radioGroup('#deckSeg', 'deck', [['play', 'Playing'], ['idle', 'Idle'], ['open', 'Open']], v => { $('#pvn').hidden = v !== 'play'; $('#pvi').hidden = v !== 'idle'; $('#pvo').hidden = v !== 'open'; }, { html: (v, r) => '<span style="padding:2px 10px;font-size:11px">' + r[0] + '</span>' });
$('input[name=deck][value=play]').checked = true; $('#pvo').hidden = true; $('#pvi').hidden = true;
[['Small', 80], ['Medium', 90], ['Normal', 100]].forEach(([l, v]) => {
  const lb = document.createElement('label'); lb.innerHTML = '<input type="radio" name="scalep" value="' + v + '"><span>' + l + ' ' + v + '%</span>';
  lb.querySelector('input').onchange = () => patch({ scale: v / 100 }); $('#scaleSeg').appendChild(lb);
});

/* tab modules: switches and drag to reorder */
let dragKey = null;
function buildMods() {
  const host = $('#mods'); host.innerHTML = '';
  S.order.forEach((k, i) => {
    const m = TABS.find(t => t[0] === k); if (!m) return;
    const on = !!S.tabs[k], only = on && Object.values(S.tabs).filter(Boolean).length === 1;
    const row = document.createElement('div'); row.className = 'mod'; row.draggable = true; row.dataset.k = k;
    row.innerHTML = '<span class="grip" title="Drag to reorder">' + ic('grip') + '</span><div class="ic">' + ic(m[3]) + '</div><div class="tx"><b>' + esc(m[1]) + '</b><p>' + esc(m[2]) + '</p></div><span class="ord">' + (i + 1) + '</span>' + toggle('tab-' + k, m[1]);
    const input = row.querySelector('input'); input.checked = on; input.disabled = only;
    input.onchange = () => patch({ tabs: { [k]: input.checked } });
    row.addEventListener('dragstart', e => { dragKey = k; row.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', k); } catch (x) {} });
    row.addEventListener('dragend', () => { dragKey = null; $$('.mod').forEach(r => r.classList.remove('drag', 'over')); });
    row.addEventListener('dragover', e => { if (dragKey && dragKey !== k) { e.preventDefault(); row.classList.add('over'); } });
    row.addEventListener('dragleave', () => row.classList.remove('over'));
    row.addEventListener('drop', e => {
      e.preventDefault(); row.classList.remove('over'); if (!dragKey || dragKey === k) return;
      const o = S.order.filter(x => x !== dragKey); o.splice(o.indexOf(k) + (S.order.indexOf(dragKey) < S.order.indexOf(k) ? 1 : 0), 0, dragKey);
      patch({ order: o });
    });
    host.appendChild(row);
  });
}

/* ---------- wiring ---------- */
$('#customC').oninput = e => later('customC', () => patch({ custom: e.target.value }));
$('#alpha').oninput = e => { fillRange(e.target); $('#alphav').textContent = e.target.value + '%'; later('alpha', () => patch({ alpha: e.target.value / 100 })); };
$('#corners').oninput = e => { fillRange(e.target); $('#cornersv').textContent = Math.round(17 * e.target.value / 50) + 'px'; later('corners', () => patch({ corners: +e.target.value })); };
$('#rim').oninput = e => { fillRange(e.target); $('#rimv').textContent = e.target.value + '%'; later('rim', () => patch({ rim: +e.target.value })); };
$('#speed').oninput = e => { fillRange(e.target); $('#speedv').textContent = (e.target.value / 100).toFixed(1) + '\u00d7'; later('speed', () => patch({ speed: +e.target.value })); };
$('#scale').oninput = e => { fillRange(e.target); $('#scalev').textContent = e.target.value + '%'; later('scale', () => patch({ scale: e.target.value / 100 })); };
$('#autoAccent').onchange = e => patch({ autoAccent: e.target.checked });
$('#stagger').onchange = e => patch({ stagger: e.target.checked });
$('#reduce').onchange = e => patch({ reduce: e.target.checked });
$('#onTop').onchange = e => patch({ onTop: e.target.checked });
$('#startup').onchange = e => patch({ startup: e.target.checked });
REST.forEach(r => { $('#rest-' + r[0]).onchange = e => patch({ rest: { [r[0]]: e.target.checked } }); });
$('#note-charging').onchange = e => patch({ notify: { charging: e.target.checked } });
$('#note-full').onchange = e => patch({ notify: { full: e.target.checked } });
const nudge = (k, d) => patch({ [k]: (S[k] || 0) + d });
$('#yMinus').onclick = () => nudge('offsetY', -5); $('#yPlus').onclick = () => nudge('offsetY', 5);
$('#xMinus').onclick = () => nudge('offsetX', -10); $('#xPlus').onclick = () => nudge('offsetX', 10);
$('#lookDef').onclick = () => { patch(DEF.look); toast('Appearance reset'); };
$('#motDef').onclick = () => { patch(DEF.motion); toast('Motion reset'); };
$('#posDef').onclick = () => { patch(DEF.pos); toast('Notch centred'); };
$('#ordDef').onclick = () => { patch({ order: TABS.map(t => t[0]) }); toast('Tab order reset'); };
$('#testAnim').onclick = () => window.cfg.test('anim');
$('#testNote').onclick = () => window.cfg.test('note');
const doExport = async () => { const r = await window.cfg.exportJson(); if (r && r.ok) toast('Saved ' + r.name); };
$('#exp1').onclick = doExport; $('#exp2').onclick = doExport;
$('#imp').onclick = async () => { const r = await window.cfg.importJson(); if (r && r.ok) toast('Profile imported'); else if (r && r.error) toast(r.error); };
$('#reset').onclick = () => { $('#modal').hidden = false; $('#myes').focus(); };
$('#mno').onclick = () => { $('#modal').hidden = true; };
$('#myes').onclick = async () => { $('#modal').hidden = true; await window.cfg.reset(); toast('Everything is back to default'); };
$('#modal').addEventListener('click', e => { if (e.target === $('#modal')) $('#modal').hidden = true; });
addEventListener('keydown', e => { if (e.key === 'Escape') $('#modal').hidden = true; });

/* ---------- show the current settings ---------- */
function setRange(sel, val, text, vsel) { const el = $(sel); if (document.activeElement !== el) el.value = val; fillRange(el); $(vsel).textContent = text; }
function paint(s) {
  S = s;
  const root = document.documentElement;
  Object.entries(T.themeVars(s)).forEach(([k, v]) => root.style.setProperty(k, v));
  $$('input[name=surface]').forEach(i => i.checked = i.value === s.surface);
  $$('input[name=motion]').forEach(i => i.checked = i.value === s.motion);
  $$('input[name=shadow]').forEach(i => i.checked = i.value === s.shadow);
  $$('input[name=dur]').forEach(i => i.checked = +i.value === s.notifyMs);
  $$('input[name=acc]').forEach(i => i.checked = !s.autoAccent && i.value.toLowerCase() === s.accent.toLowerCase());
  $('#accC').value = s.accent;
  $('#customC').value = s.custom;
  $('#rowCustom').hidden = s.surface !== 'custom';
  $('#rowAlpha').hidden = s.surface !== 'translucent';
  setRange('#alpha', Math.round(s.alpha * 100), Math.round(s.alpha * 100) + '%', '#alphav');
  setRange('#corners', s.corners, Math.round(17 * s.corners / 50) + 'px', '#cornersv');
  setRange('#rim', s.rim, s.rim + '%', '#rimv');
  setRange('#speed', s.speed, (s.speed / 100).toFixed(1) + '\u00d7', '#speedv');
  setRange('#scale', Math.round(s.scale * 100), Math.round(s.scale * 100) + '%', '#scalev');
  $$('input[name=scalep]').forEach(i => i.checked = Math.abs(+i.value / 100 - s.scale) < 0.004);
  $$('[data-ms]').forEach(el => { const m = T.MOTION[el.dataset.ms]; el.textContent = '~' + Math.round(m.dur / (s.speed / 100) * (s.reduce ? 0.02 : 1) * 1000) + 'ms'; });
  $('#autoAccent').checked = !!s.autoAccent; $('#stagger').checked = !!s.stagger; $('#reduce').checked = !!s.reduce;
  $('#onTop').checked = !!s.onTop; $('#startup').checked = !!s.startup;
  REST.forEach(r => { $('#rest-' + r[0]).checked = !!s.rest[r[0]]; });
  [['#pvn .art', 'icon'], ['#pvn .ttl2', 'title'], ['#pvn .wv', 'wave']].forEach(([sel, k]) => { const el = document.querySelector(sel); if (el) el.hidden = s.rest[k] === false; });
  document.querySelectorAll('#pvn .mono').forEach(el => { el.hidden = s.rest.time === false && !el.classList.contains('bat'); });
  const pb = document.querySelector('#pvn .bat'); if (pb) pb.hidden = s.rest.battery === false;
  $('#note-charging').checked = !!s.notify.charging; $('#note-full').checked = !!s.notify.full;
  $('#xv').textContent = s.offsetX + 'px'; $('#yv').textContent = s.offsetY + 'px';
  $('#anchor').textContent = 'Anchor: Center top \u2022 X ' + s.offsetX + 'px \u2022 Y ' + s.offsetY + 'px';
  buildMods();
}
window.cfg.get().then(paint);
window.cfg.onChange(paint);
window.cfg.display().then(d => { $('#dispTxt').textContent = d.label; });
window.cfg.appInfo().then(a => { $('#ver').textContent = 'v' + a.version; $('#aboutTxt').textContent = a.name + ' v' + a.version + ' \u2022 ' + a.platform; });
window.cfg.onWallpaper(m => toast(m));
