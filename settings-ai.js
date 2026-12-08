/* The Assistant page of the Settings window: API key, service, model, personality and reply style.
   It is added after settings.js has built the other pages, and uses the same helpers (head, card, slider, patch, toast...). */
(function () {
  const PROVIDER_ORDER = ['nvidia', 'openai', 'anthropic', 'gemini', 'custom'];
  let defs = null, keyInfo = null, removeArm = 0;

  const body =
    head('Assistant', 'Meet Coral, the assistant built into Aether. Add an API key to wake her up.', '', 'Chats stay on this PC') +
    card('key', 'Connection', 'Add an API key to wake the assistant up.',
      '<div class="row first stack"><div class="phr"><div class="l"><b>API key</b><p>Paste the key from your AI service. Keys from NVIDIA, OpenAI, Claude and Gemini are recognised automatically.</p></div></div>' +
        '<div class="aikey"><input class="tin" type="password" id="aiKey" placeholder="Paste your API key here" autocomplete="off" spellcheck="false"><button class="btn" id="aiEye" aria-label="Show or hide the key">' + ic('eye') + '</button><button class="btn pri" id="aiSave">Save key</button></div>' +
        '<div class="aistat" id="aiStat"><i></i><span>Checking...</span></div>' +
        '<div class="aibtns"><button class="btn" id="aiTest">Test connection</button><button class="btn red" id="aiRemove">Remove key</button></div>' +
        '<div class="aimsg" id="aiTestMsg" role="status"></div></div>' +
      '<div class="row"><div class="l"><b>AI service</b><p>Auto-detect looks at the start of your key. Choose one yourself if it guesses wrong.</p></div><select class="tin" id="aiProvider" aria-label="AI service"></select></div>' +
      '<div class="row stack" id="aiBaseRow" hidden><div class="phr"><div class="l"><b>Service address</b><p>The base address of an OpenAI-compatible service. It must start with https://</p></div></div><input class="tin" id="aiBase" placeholder="https://example.com/v1" autocomplete="off" spellcheck="false"></div>' +
      '<div class="row stack"><div class="phr"><div class="l"><b>Model</b><p id="aiModelHint">Leave it empty and Aether picks a model that is available right now. Model lists change often, so this is the safest choice.</p></div><button class="btn" id="aiLoad">Load models</button></div><input class="tin" id="aiModel" list="aiModelList" placeholder="Automatic (picked for you)" autocomplete="off" spellcheck="false"><datalist id="aiModelList"></datalist></div>' +
      '<p class="hint">Your key is encrypted with Windows and stays on this PC. It is only sent to the AI service you chose, and it is never included when you export your settings.</p>') +
    card('chat', 'Replies', 'How long answers are, and how much it remembers.',
      '<div class="row first"><div class="l"><b>Answer length</b><p>Short fits the small notch best.</p></div><div class="seg" id="aiStyle"></div></div>' +
      '<div class="row stack"><div class="phr"><div class="l"><b>Memory</b><p>How many of the latest messages it can see in a chat.</p></div><span class="val" id="aiMemV"></span></div><div class="srow"><small>2</small>' + slider('aiMem', 2, 30) + '<small>30</small></div></div>' +
      '<div class="row stack"><div class="phr"><div class="l"><b>Creativity</b><p>Lower is more exact, higher is more imaginative.</p></div><span class="val" id="aiTempV"></span></div><div class="srow"><small>Exact</small>' + slider('aiTemp', 0, 100, 5) + '<small>Creative</small></div></div>' +
      '<p class="hint">Chats are only kept in memory and disappear when you quit Aether. Your messages are sent to the AI service you chose, so avoid typing secrets.</p>');

  /* ---------- add the page after the others ---------- */
  const nav = document.createElement('button');
  nav.className = 'nav'; nav.dataset.page = 'assistant'; nav.innerHTML = ic('sparkle') + '<span>Assistant</span>';
  const sec = document.createElement('section');
  sec.className = 'page'; sec.dataset.page = 'assistant'; sec.hidden = true; sec.innerHTML = body;
  $('#nav').insertBefore(nav, $('.nav[data-page="general"]'));
  $('#pages').insertBefore(sec, $('.page[data-page="general"]'));
  function showPage(name) {
    $$('.nav').forEach(x => { if (x.dataset.page === name) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
    $$('.page').forEach(p => p.hidden = p.dataset.page !== name);
    $('.scroll').scrollTop = 0;
  }
  nav.onclick = () => showPage('assistant');
  window.cfg.onGoto && window.cfg.onGoto(p => { if (p === 'assistant') showPage('assistant'); });
  if (/[?&]page=assistant\b/.test(location.search)) showPage('assistant');

  /* ---------- key ---------- */
  const say = (text, kind) => { const m = $('#aiTestMsg'); m.textContent = text || ''; m.className = 'aimsg' + (kind ? ' ' + kind : ''); };
  async function refreshKey() {
    keyInfo = await window.cfg.aiKeyStatus();
    if (!keyInfo) return;
    const st = $('#aiStat');
    st.classList.toggle('on', keyInfo.has);
    if (!keyInfo.available) st.lastElementChild.textContent = 'Secure storage is not available on this PC, so a key cannot be saved.';
    else if (keyInfo.has) st.lastElementChild.textContent = 'Key saved (' + keyInfo.hint + '). Using ' + keyInfo.providerName + (keyInfo.model ? ', model ' + keyInfo.model : ', model chosen automatically') + '.';
    else st.lastElementChild.textContent = 'No key saved yet.';
    $('#aiTest').hidden = !keyInfo.has; $('#aiRemove').hidden = !keyInfo.has; $('#aiLoad').disabled = !keyInfo.has;
    $('#aiKey').placeholder = keyInfo.has ? 'Paste a new key to replace the saved one' : 'Paste your API key here';
    $('#aiModel').placeholder = keyInfo.model ? 'Automatic: ' + keyInfo.model : 'Automatic (picked for you)';
  }
  $('#aiEye').onclick = () => { const k = $('#aiKey'); k.type = k.type === 'password' ? 'text' : 'password'; };
  const saveKey = async () => {
    const v = $('#aiKey').value.trim();
    if (!v) { say('Paste your API key first.', 'bad'); return; }
    $('#aiSave').disabled = true;
    const r = await window.cfg.aiKeySet(v);
    $('#aiSave').disabled = false;
    if (!r || !r.ok) { say((r && r.message) || 'The key was not saved.', 'bad'); return; }
    $('#aiKey').value = ''; $('#aiKey').type = 'password';
    say('Key saved. It looks like a ' + r.detectedName + ' key. Press Test connection to check it.', 'ok');
    toast('API key saved');
    refreshKey();
  };
  $('#aiSave').onclick = saveKey;
  $('#aiKey').addEventListener('keydown', e => { if (e.key === 'Enter') saveKey(); });
  $('#aiRemove').onclick = async () => {
    const b = $('#aiRemove');
    if (!removeArm) { removeArm = setTimeout(() => { removeArm = 0; b.textContent = 'Remove key'; }, 3000); b.textContent = 'Click again to remove'; return; }
    clearTimeout(removeArm); removeArm = 0; b.textContent = 'Remove key';
    await window.cfg.aiKeyClear(); say('Key removed.', ''); toast('API key removed'); refreshKey();
  };
  $('#aiTest').onclick = async () => {
    const b = $('#aiTest'); b.disabled = true; say('Testing the connection...', '');
    const r = await window.cfg.aiTest();
    b.disabled = false;
    if (r && r.ok) { say('\u2713 ' + r.message + ' (' + r.ms + ' ms)', 'ok'); refreshKey(); } else say('\u2715 ' + ((r && r.message) || 'The test failed.'), 'bad');
  };

  /* ---------- service and model ---------- */
  async function loadDefs() {
    defs = await window.cfg.aiDefaults();
    if (!defs) return;
    const sel = $('#aiProvider');
    sel.innerHTML = '<option value="auto">Auto-detect from my key</option>' + PROVIDER_ORDER.map(k => '<option value="' + k + '">' + esc(defs.providers[k].name) + '</option>').join('');
    if (S) paintAi(S);
  }
  $('#aiProvider').onchange = e => { patch({ aiProvider: e.target.value }); setTimeout(refreshKey, 80); };
  $('#aiBase').addEventListener('change', e => { patch({ aiBaseUrl: e.target.value.trim() }); setTimeout(refreshKey, 80); });
  $('#aiModel').addEventListener('change', e => { patch({ aiModel: e.target.value.trim() }); setTimeout(refreshKey, 80); });
  $('#aiLoad').onclick = async () => {
    const b = $('#aiLoad'); b.disabled = true; say('Loading the models...', '');
    const r = await window.cfg.aiModels();
    b.disabled = !(keyInfo && keyInfo.has);
    if (r && r.ok) {
      $('#aiModelList').innerHTML = r.models.map(m => '<option value="' + esc(m) + '"></option>').join('');
      say(r.models.length + ' models found. Click the Model box and pick one.', 'ok');
    } else say((r && r.message) || 'Could not load the model list.', 'bad');
  };

  /* ---------- personality and replies ---------- */
  radioGroup('#aiStyle', 'aistyle', [['short', 'Short'], ['normal', 'Normal'], ['detailed', 'Detailed']], v => patch({ aiStyle: v }), { html: (v, r) => '<span>' + r[0] + '</span>' });
  $('#aiMem').addEventListener('input', e => { fillRange(e.target); $('#aiMemV').textContent = e.target.value + ' messages'; later('aiMem', () => patch({ aiMemory: +e.target.value })); });
  $('#aiTemp').addEventListener('input', e => { fillRange(e.target); $('#aiTempV').textContent = e.target.value + '%'; later('aiTemp', () => patch({ aiTemp: +e.target.value / 100 })); });

  /* ---------- show the current settings ---------- */
  function paintAi(s) {
    if (!s || typeof s.aiStyle !== 'string') return;
    if (defs) {
      $('#aiProvider').value = s.aiProvider;
      $('#aiBaseRow').hidden = s.aiProvider !== 'custom';
    }
    if (document.activeElement !== $('#aiBase')) $('#aiBase').value = s.aiBaseUrl;
    if (document.activeElement !== $('#aiModel')) $('#aiModel').value = s.aiModel;
    const st = document.querySelector('input[name="aistyle"][value="' + s.aiStyle + '"]'); if (st) st.checked = true;
    const mem = $('#aiMem'); if (document.activeElement !== mem) mem.value = s.aiMemory; fillRange(mem); $('#aiMemV').textContent = s.aiMemory + ' messages';
    const tp = $('#aiTemp'); if (document.activeElement !== tp) tp.value = Math.round(s.aiTemp * 100); fillRange(tp); $('#aiTempV').textContent = Math.round(s.aiTemp * 100) + '%';
  }
  window.cfg.onChange(paintAi);
  window.cfg.onAiChanged(refreshKey);
  loadDefs().then(refreshKey);
  if (S) paintAi(S); else window.cfg.get().then(s => paintAi(s));
})();
