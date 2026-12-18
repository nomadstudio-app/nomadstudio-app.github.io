/* Nomad Studio page editor.
   Text marked data-edit="key" and photos marked data-edit-img="key" inside a [data-content="page"] element
   load from Supabase (site_settings, key content_<page>), update live when an editor publishes,
   and become editable in place for editors and the admin. */
(function () {
  'use strict';
  var C = window.NOMAD_CLOUD, root = document.querySelector('[data-content]');
  if (!C || !root) return;
  var PAGE = root.getAttribute('data-content'), KEY = 'content_' + PAGE, CACHE = 'nsc-' + PAGE;
  var SB_LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js';
  var TOKEN = 'sb-' + C.url.replace(/^https:\/\//, '').split('.')[0] + '-auth-token';
  var texts = [].slice.call(root.querySelectorAll('[data-edit]'));
  var imgs = [].slice.call(root.querySelectorAll('[data-edit-img]'));
  var defaults = {}, live = {}, draft = null, editing = false, bar = null, pill = null, client = null;
  texts.forEach(function (e) { defaults[e.getAttribute('data-edit')] = e.textContent.trim(); });
  imgs.forEach(function (e) { defaults[e.getAttribute('data-edit-img')] = ''; });

  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function val(v, k) { return v && typeof v[k] === 'string' && v[k].trim() ? v[k] : ''; }

  /* ---------- show published content ---------- */
  function apply(v) {
    live = v || {};
    if (editing) return;
    texts.forEach(function (e) { var k = e.getAttribute('data-edit'), t = val(live, k) || defaults[k]; if (e.textContent !== t) e.textContent = t; });
    imgs.forEach(function (e) { var u = val(live, e.getAttribute('data-edit-img')); if (u) setImg(e, u); else if (e.__orig) { e.src = e.__orig; e.__orig = null; e.removeAttribute('data-has-edit'); } });
    root.classList.add('ns-content-ready');
    document.dispatchEvent(new CustomEvent('ns-content', { detail: live }));
  }
  function setImg(e, u) { if (e.tagName === 'IMG') { if (e.getAttribute('src') !== u) e.src = u; } else e.style.backgroundImage = 'url("' + u.replace(/"/g, '%22') + '")'; e.setAttribute('data-has-edit', '1'); }
  window.nomadContentImage = function (k) { return val(live, k); };

  try { var cached = JSON.parse(ls(CACHE) || 'null'); if (cached) apply(cached); } catch (e) {}
  fetch(C.url + '/rest/v1/site_settings?select=value&key=eq.' + KEY, { headers: { apikey: C.key }, cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (rows) { if (!rows) return; var v = rows[0] ? rows[0].value : {}; ls(CACHE, JSON.stringify(v)); apply(v); })
    .catch(function () { root.classList.add('ns-content-ready'); });

  /* ---------- live updates and editor check need supabase-js ---------- */
  function lib() {
    if (window.supabase) return Promise.resolve();
    return new Promise(function (res, rej) {
      var ex = document.getElementById('nsSbLib');
      if (ex) { ex.addEventListener('load', res); ex.addEventListener('error', rej); setTimeout(function () { window.supabase ? res() : 0; }, 50); return; }
      var s = document.createElement('script'); s.src = SB_LIB; s.async = true; s.id = 'nsSbLib'; s.onload = res; s.onerror = rej; document.head.appendChild(s);
    });
  }
  function start() {
    lib().then(function () {
      client = window.nomadClient && window.nomadClient();
      if (!client) return;
      client.channel('content-' + PAGE)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'site_settings', filter: 'key=eq.' + KEY }, function (p) {
          var v = (p.new && p.new.value) || {}; ls(CACHE, JSON.stringify(v)); apply(v);
        }).subscribe();
      if (ls(TOKEN)) checkEditor();
    }).catch(function () {});
  }
  if (document.readyState === 'complete') setTimeout(start, 300); else window.addEventListener('load', function () { setTimeout(start, 300); });

  async function checkEditor() {
    var u = await client.auth.getUser(); var user = u && u.data && u.data.user; if (!user) return;
    var r = await client.from('profiles').select('is_admin,is_editor').eq('id', user.id).maybeSingle();
    if (r.error) r = await client.from('profiles').select('is_admin').eq('id', user.id).maybeSingle();
    var p = r.data; if (!p || !(p.is_admin || p.is_editor)) return;
    makePill();
    if (/[?&]edit=1/.test(location.search)) startEdit();
  }

  /* ---------- editor UI ---------- */
  var css = '.ns-ed-pill{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:5000;display:flex;gap:6px;background:#2a211b;color:#fff;border-radius:999px;padding:6px;box-shadow:0 10px 30px rgba(42,33,27,.3);font:600 14px/1 Figtree,system-ui,sans-serif}' +
    '.ns-ed-pill[hidden]{display:none}body[data-app]:not([data-app=home]) .ns-ed-pill{display:none}body[data-app] .ns-ed-pill{bottom:calc(var(--dock,84px) + 8px)}' +
    '.ns-ed-pill button,.ns-ed-pill a,.ns-ed-bar button{font:inherit;border:0;border-radius:999px;padding:10px 16px;cursor:pointer;text-decoration:none;color:inherit;background:transparent}' +
    '.ns-ed-pill button:first-child,.ns-ed-bar .go{background:#fff;color:#2a211b}.ns-ed-pill a:hover,.ns-ed-pill button:hover{opacity:.9}' +
    '.ns-ed-bar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:5001;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px;max-width:calc(100vw - 20px);background:#2a211b;color:#fff;border-radius:22px;padding:8px 8px 8px 16px;box-shadow:0 14px 40px rgba(42,33,27,.35);font:600 14px/1.2 Figtree,system-ui,sans-serif}' +
    '.ns-ed-bar .msg{font-weight:500;opacity:.85;margin-right:6px}.ns-ed-bar button{background:rgba(255,255,255,.12);color:#fff}.ns-ed-bar button:hover{background:rgba(255,255,255,.2)}.ns-ed-bar .go{background:#fff;color:#2a211b}.ns-ed-bar button:disabled{opacity:.5}' +
    'body.ns-editing [data-edit]{outline:1.5px dashed rgba(176,122,79,.85);outline-offset:4px;border-radius:4px;cursor:text;min-width:1ch}body.ns-editing [data-edit]:hover{outline-color:#b07a4f;background:rgba(255,255,255,.08)}' +
    'body.ns-editing [data-edit]:focus{outline:2px solid #b07a4f;background:rgba(255,255,255,.14)}body.ns-editing [data-edit].ns-changed{outline-style:solid}' +
    'body.ns-editing [data-edit-img]{outline:2px dashed rgba(255,255,255,.7);outline-offset:-10px}' +
    '@media(max-width:600px){.ns-ed-bar .msg{width:100%;text-align:center;margin:2px 0 4px}}';
  function addCss() { if (document.getElementById('nsEdCss')) return; var s = document.createElement('style'); s.id = 'nsEdCss'; s.textContent = css; document.head.appendChild(s); }

  function makePill() {
    addCss(); if (pill) return;
    pill = document.createElement('div'); pill.className = 'ns-ed-pill'; pill.setAttribute('role', 'group'); pill.setAttribute('aria-label', 'Page editor');
    var other = PAGE === 'landing' ? null : (location.pathname.indexOf('/app') >= 0 ? '../?edit=1' : null);
    pill.innerHTML = '<button type="button" data-ed="start">Edit this page</button>' + (other ? '<a href="' + other + '">Edit landing page</a>' : '');
    pill.querySelector('[data-ed=start]').onclick = startEdit;
    document.body.appendChild(pill);
  }

  function startEdit() {
    if (editing) return; editing = true; draft = Object.assign({}, live);
    imgs.forEach(function (e) { if (e.tagName === 'IMG' && !val(live, e.getAttribute('data-edit-img'))) e.__orig = e.currentSrc || e.src; });
    document.body.classList.add('ns-editing'); if (pill) pill.hidden = true;
    texts.forEach(function (e) {
      try { e.contentEditable = 'plaintext-only'; } catch (x) { e.contentEditable = 'true'; }
      if (e.contentEditable !== 'plaintext-only') e.contentEditable = 'true';
      e.spellcheck = true;
    });
    bar = document.createElement('div'); bar.className = 'ns-ed-bar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Editing this page');
    bar.innerHTML = '<span class="msg" aria-live="polite">Click any outlined text to change it.</span>' +
      (imgs.length ? '<button type="button" data-ed="photo">Change photo</button>' : '') +
      '<button type="button" data-ed="reset">Reset to original</button><button type="button" data-ed="cancel">Cancel</button><button type="button" class="go" data-ed="publish">Publish</button>';
    document.body.appendChild(bar);
    bar.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-ed]'); if (!b) return; var a = b.getAttribute('data-ed');
      if (a === 'publish') publish(); else if (a === 'cancel') stopEdit(true); else if (a === 'reset') resetAll(); else if (a === 'photo') pickPhoto();
    });
    texts[0] && texts[0].focus();
    msg('Click any outlined text to change it. Publish puts it live for everyone.');
  }
  function stopEdit(revert) {
    editing = false; document.body.classList.remove('ns-editing');
    texts.forEach(function (e) { e.removeAttribute('contenteditable'); e.classList.remove('ns-changed'); });
    if (bar) bar.remove(); bar = null; if (pill) pill.hidden = false;
    apply(live);
  }
  function msg(t) { var m = bar && bar.querySelector('.msg'); if (m) m.textContent = t; }
  function dirty() {
    var d = collect(); return JSON.stringify(d) !== JSON.stringify(clean(live));
  }
  function clean(v) { var o = {}; Object.keys(v || {}).forEach(function (k) { if (typeof v[k] === 'string' && v[k].trim()) o[k] = v[k]; }); return o; }
  function collect() {
    var o = {};
    texts.forEach(function (e) { var k = e.getAttribute('data-edit'), t = e.textContent.replace(/\s+/g, ' ').trim(); if (t && t !== defaults[k]) o[k] = t; });
    imgs.forEach(function (e) { var k = e.getAttribute('data-edit-img'); if (draft && val(draft, k)) o[k] = draft[k]; });
    return o;
  }
  function resetAll() {
    texts.forEach(function (e) { e.textContent = defaults[e.getAttribute('data-edit')]; e.classList.add('ns-changed'); });
    imgs.forEach(function (e) { draft[e.getAttribute('data-edit-img')] = ''; });
    msg('Back to the original wording. Publish to make it live.');
  }
  async function publish() {
    var b = bar.querySelector('[data-ed=publish]'); b.disabled = true; b.textContent = 'Publishing…';
    var v = collect();
    var r = await client.from('site_settings').upsert({ key: KEY, value: v, updated_at: new Date().toISOString() });
    b.disabled = false; b.textContent = 'Publish';
    if (r.error) { msg('Could not publish: ' + r.error.message); return; }
    ls(CACHE, JSON.stringify(v)); live = v; draft = Object.assign({}, v);
    texts.forEach(function (e) { e.classList.remove('ns-changed'); });
    msg('Published. The live page is updated for everyone.');
  }
  function pickPhoto() {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/jpeg,image/png,image/webp';
    inp.onchange = async function () {
      var f = inp.files && inp.files[0]; if (!f) return; msg('Uploading photo…');
      try {
        var blob = await shrink(f), path = 'content/' + PAGE + '-' + Date.now() + '.jpg';
        var up = await client.storage.from(C.bucket).upload(path, blob, { contentType: 'image/jpeg', upsert: false });
        if (up.error) throw up.error;
        var url = client.storage.from(C.bucket).getPublicUrl(path).data.publicUrl;
        imgs.forEach(function (e) { draft[e.getAttribute('data-edit-img')] = url; setImg(e, url); });
        msg('New photo in place. Publish to make it live.');
      } catch (e) { msg('Photo upload failed: ' + (e.message || e)); }
    };
    inp.click();
  }
  function shrink(f) {
    return new Promise(function (res, rej) {
      var im = new Image(), u = URL.createObjectURL(f);
      im.onload = function () { var s = Math.min(1, 2200 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(function (b) { b ? res(b) : rej(new Error('Could not read that photo')); }, 'image/jpeg', 0.86); };
      im.onerror = function () { rej(new Error('Could not read that photo')); }; im.src = u;
    });
  }
  /* while editing: links don't navigate, Enter finishes a line, pasted text stays plain */
  document.addEventListener('click', function (e) { if (editing && e.target.closest('[data-edit]') && e.target.closest('a,button')) e.preventDefault(); }, true);
  document.addEventListener('keydown', function (e) { if (editing && e.key === 'Enter' && e.target.closest && e.target.closest('[data-edit]')) { e.preventDefault(); e.target.blur(); } });
  document.addEventListener('paste', function (e) { if (!editing || !e.target.closest || !e.target.closest('[data-edit]')) return; e.preventDefault(); var t = (e.clipboardData || window.clipboardData).getData('text').replace(/\s+/g, ' '); document.execCommand('insertText', false, t); });
  document.addEventListener('input', function (e) { if (editing && e.target.closest && e.target.closest('[data-edit]')) { e.target.closest('[data-edit]').classList.add('ns-changed'); msg('Unpublished changes. Publish to make them live.'); } });
  window.addEventListener('beforeunload', function (e) { if (editing && dirty()) { e.preventDefault(); e.returnValue = ''; } });
})();
