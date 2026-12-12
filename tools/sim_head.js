/* Practice mode: the whole team backend runs inside this phone with made-up kids.
   Nothing here reaches the real team sheet, Drive or email. Built by tools/mkpractice.py. */
(function () {
  var PAPI = 'https://practice.f2c/api';
  var RAW = { get: Storage.prototype.getItem, set: Storage.prototype.setItem, del: Storage.prototype.removeItem };
  // keep practice keys apart from the real app's keys (same website)
  Storage.prototype.getItem = function (k) { return RAW.get.call(this, 'p:' + k); };
  Storage.prototype.setItem = function (k, v) { return RAW.set.call(this, 'p:' + k, v); };
  Storage.prototype.removeItem = function (k) { return RAW.del.call(this, 'p:' + k); };
  function rget(k) { return RAW.get.call(localStorage, k); }
  function rset(k, v) { try { RAW.set.call(localStorage, k, v); } catch (e) {} }

  /* ---- stand-ins for the Google services the backend uses ---- */
  function Range(sh, r, c, nr, nc) { this.sh = sh; this.r = r; this.c = c; this.nr = nr; this.nc = nc; }
  Range.prototype.getValues = function () { var o = []; for (var i = 0; i < this.nr; i++) { var row = []; for (var j = 0; j < this.nc; j++) { var v = (this.sh.d[this.r - 1 + i] || [])[this.c - 1 + j]; row.push(v === undefined || v === null ? '' : v); } o.push(row); } return o; };
  Range.prototype.setValues = function (v) { for (var i = 0; i < this.nr; i++) { var ri = this.r - 1 + i; while (this.sh.d.length <= ri) this.sh.d.push([]); for (var j = 0; j < this.nc; j++) this.sh.d[ri][this.c - 1 + j] = v[i][j]; } return this; };
  Range.prototype.setValue = function (v) { return this.setValues([[v]]); };
  Range.prototype.clearContent = function () { var e = []; for (var i = 0; i < this.nr; i++) { e.push(new Array(this.nc).fill('')); } return this.setValues(e); };
  ['setFontWeight', 'setBackground', 'setFontColor', 'setNumberFormat'].forEach(function (f) { Range.prototype[f] = function () { return this; }; });
  function Sheet(n, d) { this.n = n; this.d = d || []; }
  Sheet.prototype.getLastRow = function () { var n = this.d.length; while (n && !(this.d[n - 1] || []).some(function (v) { return v !== '' && v != null; })) n--; return n; };
  Sheet.prototype.getRange = function (r, c, nr, nc) { return new Range(this, r, c, nr || 1, nc || 1); };
  Sheet.prototype.getDataRange = function () { var n = Math.max(1, this.getLastRow()), w = 1; this.d.forEach(function (r) { if (r && r.length > w) w = r.length; }); return new Range(this, 1, 1, n, w); };
  Sheet.prototype.appendRow = function (row) { this.d.length = this.getLastRow(); this.d.push(row.slice()); };
  Sheet.prototype.deleteRow = function (r) { this.d.splice(r - 1, 1); };
  Sheet.prototype.getMaxColumns = function () { return 26; }; Sheet.prototype.getMaxRows = function () { return 1000; };
  Sheet.prototype.insertColumnsAfter = function () {}; Sheet.prototype.setFrozenRows = function () {};

  var DB = null; try { DB = JSON.parse(rget('f2cp-db') || 'null'); } catch (e) {}
  var fresh = !DB; if (!DB) DB = { sheets: {}, props: {} };
  var SS = { sheets: {}, getId: function () { return 'practice'; }, getSheetByName: function (n) { return this.sheets[n] || null; },
    insertSheet: function (n) { return this.sheets[n] = new Sheet(n); }, getSheets: function () { var s = this.sheets; return Object.keys(s).map(function (k) { return s[k]; }); },
    deleteSheet: function (s) { delete this.sheets[s.n]; } };
  Object.keys(DB.sheets).forEach(function (n) { SS.sheets[n] = new Sheet(n, DB.sheets[n]); });
  var props = DB.props, cache = {}, MAIL = [];
  function save() { var o = { sheets: {}, props: props }; Object.keys(SS.sheets).forEach(function (n) { o.sheets[n] = SS.sheets[n].d; }); rset('f2cp-db', JSON.stringify(o)); }
  function hash(s) {   // stands in for SHA-256: same text in, same long code out
    var out = ''; for (var k = 0; k < 4; k++) { var h1 = 0xdeadbeef ^ k, h2 = 0x41c6ce57 ^ k; for (var i = 0; i < s.length; i++) { var ch = s.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
      h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
      out += (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36); } return out;
  }
  function uuid() { var h = ''; for (var i = 0; i < 32; i++) h += Math.floor(Math.random() * 16).toString(16); return h.slice(0, 8) + '-' + h.slice(8, 12) + '-4' + h.slice(13, 16) + '-a' + h.slice(17, 20) + '-' + h.slice(20, 32); }
  /* Shared test data: every change runs on each coach's phone with the same clock and the same random numbers, so all test phones hold the same data. */
  var RDate = Date, RRand = Math.random;
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function withDet(det, f) {
    var fix = det.now, rnd = mulberry(det.seed);
    function FD(a, b, c, d, e, g, h) { if (!(this instanceof FD)) return new RDate(fix).toString(); var n = arguments.length; return n === 0 ? new RDate(fix) : n === 1 ? new RDate(a) : new RDate(a, b, c === undefined ? 1 : c, d || 0, e || 0, g || 0, h || 0); }
    FD.now = function () { return fix; }; FD.UTC = RDate.UTC; FD.parse = RDate.parse; FD.prototype = RDate.prototype;
    window.Date = FD; Math.random = rnd;
    try { return f(); } finally { window.Date = RDate; Math.random = RRand; }
  }
  var folder = { getId: function () { return 'practice-folder'; }, createFolder: function () { return folder; }, createFile: function () { return { getId: function () { return 'practice-video'; } }; } };
  var G = {
    SpreadsheetApp: { getActiveSpreadsheet: function () { return SS; }, openById: function () { return SS; } },
    PropertiesService: { getScriptProperties: function () { return { getProperty: function (k) { return props[k] == null ? null : props[k]; }, setProperty: function (k, v) { props[k] = v; }, deleteProperty: function (k) { delete props[k]; } }; } },
    CacheService: { getScriptCache: function () { return { get: function (k) { return cache[k] == null ? null : cache[k]; }, put: function (k, v) { cache[k] = v; }, remove: function (k) { delete cache[k]; } }; } },
    MailApp: { sendEmail: function (o) { MAIL.push(o); }, getRemainingDailyQuota: function () { return 1500; } },
    UrlFetchApp: { fetch: function () { return { getContentText: function () { return '{"ok":false,"error":"F2C:signed_out:x"}'; } }; } },
    LockService: { getScriptLock: function () { return { waitLock: function () {}, releaseLock: function () {} }; } },
    Session: { getEffectiveUser: function () { return { getEmail: function () { return 'nruffin@theruffingroup.com'; } }; }, getScriptTimeZone: function () { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Chicago'; } },
    Utilities: { getUuid: uuid, DigestAlgorithm: { SHA_256: 'sha256' }, computeDigest: function (a, s) { return hash(s); }, base64EncodeWebSafe: function (b) { return String(b); },
      base64Decode: function () { return []; }, newBlob: function () { return {}; },
      formatDate: function (d, tz) { return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); } },
    DriveApp: { createFolder: function () { return folder; }, getFolderById: function () { return folder; } },
    ScriptApp: { getProjectTriggers: function () { return []; }, deleteTrigger: function () {}, newTrigger: function () { var t = { timeBased: function () { return t; }, everyMinutes: function () { return t; }, everyHours: function () { return t; }, create: function () { return t; } }; return t; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: function (t) { return { t: t, setMimeType: function () { return this; } }; } },
    HtmlService: { createHtmlOutput: function () { return { setTitle: function () { return this; } }; } }
  };
  var B = (function (SpreadsheetApp, PropertiesService, CacheService, MailApp, UrlFetchApp, LockService, Session, Utilities, DriveApp, ScriptApp, ContentService, HtmlService) {
/*CODE_GS*/
    return { doPost: doPost, setup: setup, requestCode: requestCode, verifyCode: verifyCode };
  })(G.SpreadsheetApp, G.PropertiesService, G.CacheService, G.MailApp, G.UrlFetchApp, G.LockService, G.Session, G.Utilities, G.DriveApp, G.ScriptApp, G.ContentService, G.HtmlService);

  /* ---- made-up team ---- */
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  var KIDS = [['Ava', 13.2, 28.1, 9.1], ['Marcus', 12.1, 25.6, 8.3], ['Zoe', 14.0, 30.2, 9.6], ['Tyler', 12.6, 26.9, 8.7], ['Maya', 13.6, 29.0, 9.3],
    ['Elijah', 11.9, 25.1, 8.1], ['Chloe', 14.4, 31.0, 9.8], ['Isaiah', 12.4, 26.3, 8.5], ['Lily', 13.9, 29.8, 9.5], ['Jordan', 12.9, 27.4, 8.9]];
  var ITEMS = [{ name: '60 m build-ups', reps: 3, target: 'Rep 1 at 70%, rep 2 at 80%, rep 3 at 90%', rest: 'Walk back, then 60 s' },
    { name: '200 m repeats', reps: 6, target: '85% effort · smooth and relaxed', rest: '3 min between reps, 6 min after rep 3' },
    { name: 'Cooldown', reps: 1, target: '400 m walk or easy jog, then 5 min static stretch', rest: '' }];
  function seed() {
    B.setup();
    var u = SS.getSheetByName('Users'), now = new Date().toISOString();
    u.appendRow(['theruffinhome@gmail.com', 'Deidra Ruffin', 'coach', '', '', true, now, '']);
    KIDS.forEach(function (k) { u.appendRow([k[0].toLowerCase() + '.practice@pending.f2c', k[0], 'athlete', '', '', true, now, '']); });
    u.appendRow(['parent.practice@pending.f2c', 'Practice Parent', 'parent', '', KIDS.map(function (k) { return k[0].toLowerCase() + '.practice@pending.f2c'; }).join(','), true, now, '']);
    SS.getSheetByName('Consents').appendRow(['parent.practice@pending.f2c', 'Practice Parent', 'parent', '', now, '1']);
    var t = SS.getSheetByName('Times'), dd = new Date(Date.now() - 6 * 864e5), d = dd.getFullYear() + '-' + ('0' + (dd.getMonth() + 1)).slice(-2) + '-' + ('0' + dd.getDate()).slice(-2);
    KIDS.forEach(function (k, i) { var a = k[0].toLowerCase() + '.practice@pending.f2c';
      [['100m', k[1]], ['200m', k[2]], ['60m', k[3]]].forEach(function (e, j) { t.appendRow(['tp' + i + j, d, a, e[0], e[1].toFixed(2), 'hand', 'Practice trial', 'practice', now]); }); });
  }
  function dailyWorkout() {
    var w = SS.getSheetByName('Workouts'), d = today(), rows = w.getDataRange().getValues(), have = {};
    rows.forEach(function (r) { have[r[0]] = 1; });
    /* Test mode opened from the real app: today's real workouts (and the coaches' games) are copied in, so you can run today's plan on made-up kids. */
    var real = null; try { real = JSON.parse(rget('f2cp-real') || 'null'); } catch (e) {}
    if (real && real.d === d) {
      (real.ws || []).forEach(function (x, i) { var id = 'wreal' + i + d.replace(/-/g, ''); if (!have[id]) w.appendRow([id, d, 'All', x.title, JSON.stringify(x.items || []), x.notes || '', 'practice', new Date().toISOString()]); });
      (real.games || []).forEach(function (x) { if (!have[x.id]) w.appendRow([x.id, x.date, 'Games', x.title, JSON.stringify(x.items || []), x.notes || '', 'practice', new Date().toISOString()]); });
      if ((real.ws || []).length) return;
    }
    if (rows.some(function (r) { return r[1] === d; })) return;
    w.appendRow(['wprac' + d.replace(/-/g, ''), d, 'All', 'Practice 200s', JSON.stringify(ITEMS), 'Practice workout. Made-up kids, so try anything.', 'practice', new Date().toISOString()]);
  }
  function midnight() { var d = new RDate(); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function reseed() { SS.sheets = {}; props = DB.props = {}; withDet({ now: midnight(), seed: 7 }, function () { seed(); }); }
  if (fresh) reseed();
  withDet({ now: midnight(), seed: 8 }, function () { dailyWorkout(); }); save();

  var SYNC = { topic: 'f2ct-test-sync-v1-q7x', st: null, ready: null, es: null, busy: Promise.resolve() };
  try { SYNC.st = JSON.parse(rget('f2cp-sync') || 'null'); } catch (e) {}
  if (!SYNC.st) SYNC.st = { epoch: '', applied: {} };
  function syncSave() { var ks = Object.keys(SYNC.st.applied); if (ks.length > 3000) ks.slice(0, ks.length - 3000).forEach(function (k) { delete SYNC.st.applied[k]; }); rset('f2cp-sync', JSON.stringify(SYNC.st)); }
  function exec(body, det, remote) {
    var o = {}; try { o = JSON.parse(body || '{}'); } catch (e) {}
    det = det || { now: RDate.now(), seed: Math.floor(RRand() * 2147483647) };
    var t = withDet(det, function () { return B.doPost({ postData: { contents: body || '{}' } }).t; }); save();
    if (!remote && o.fn && o.fn !== 'load' && body.length < 900000) {
      var id = 'c' + det.now.toString(36) + det.seed.toString(36); SYNC.st.applied[id] = 1; syncSave();
      realFetch('https://ntfy.sh/' + SYNC.topic, { method: 'POST', body: JSON.stringify({ k: 'call', id: id, body: body, det: det }) }).catch(function () {});
    }
    return t;
  }
  function call(fn, args) { var o = JSON.parse(exec(JSON.stringify({ fn: fn, args: args || [] }))); if (!o.ok) throw new Error(o.error); return o.result; }
  function msgOf(n) { if (!n || n.event !== 'message') return Promise.resolve(null); if (n.attachment && n.attachment.url) return realFetch(n.attachment.url).then(function (r) { return r.text(); }).then(function (t) { try { return JSON.parse(t); } catch (e) { return null; } }).catch(function () { return null; }); try { return Promise.resolve(JSON.parse(n.message)); } catch (e) { return Promise.resolve(null); } }
  function wipe(epoch) { reseed(); withDet({ now: midnight(), seed: 8 }, function () { dailyWorkout(); }); save(); SYNC.st = { epoch: epoch, applied: {} }; syncSave(); Object.keys(localStorage).forEach(function (k) { if (k.indexOf('p:') === 0 && k !== 'p:f2ct-token' && k !== 'p:f2ct-email') RAW.del.call(localStorage, k); }); }
  function applyMsg(n, m, live) {
    if (!m) return false;
    if (m.k === 'reset') { if (SYNC.st.epoch !== n.id) { wipe(n.id); if (live) { RAW.del.call(localStorage, 'p:f2ct-token'); location.reload(); } } return false; }
    if (m.k === 'call' && m.id && !SYNC.st.applied[m.id] && m.det) { SYNC.st.applied[m.id] = 1; syncSave(); SYNC.got = (SYNC.got || 0) + 1; try { exec(m.body, m.det, true); } catch (e) {} syncShow(); return true; }
    return false;
  }
  var realFetch = window.fetch.bind(window);
  SYNC.ready = new Promise(function (done) {
    var fin = function () { done(); live(); }, to = setTimeout(fin, 6000);
    realFetch('https://ntfy.sh/' + SYNC.topic + '/json?poll=1&since=12h').then(function (r) { return r.text(); }).then(function (t) {
      var ns = t.split('\n').filter(String).map(function (l) { try { return JSON.parse(l); } catch (e) { return null; } }).filter(function (n) { return n && n.event === 'message'; });
      return Promise.all(ns.map(msgOf)).then(function (ms) {
        var last = -1; ms.forEach(function (m, i) { if (m && m.k === 'reset') last = i; });
        var ep = last >= 0 ? ns[last].id : 'start';
        if (SYNC.st.epoch !== ep) { wipe(ep); if (localStorage.getItem('f2ct-token')) { RAW.del.call(localStorage, 'p:f2ct-token'); location.reload(); return; } }
        for (var i = last + 1; i < ns.length; i++) applyMsg(ns[i], ms[i], false);
        SYNC.lastId = ns.length ? ns[ns.length - 1].id : '';
      });
      SYNC.ok = true;
    }).catch(function () { SYNC.ok = false; }).then(function () { clearTimeout(to); fin(); });
  });
  function syncShow() {
    var x = document.getElementById('psync'); if (!x) return;
    var on = SYNC.es && SYNC.es.readyState === 1;
    x.textContent = on ? '· shared ✓' + (SYNC.got ? ' ' + SYNC.got : '') : SYNC.ok === false ? '· not shared (no signal)' : '· connecting…';
  }
  setInterval(syncShow, 2000);
  function live() {
    if (SYNC.es) return;
    try {
      SYNC.es = new EventSource('https://ntfy.sh/' + SYNC.topic + '/sse?since=' + (SYNC.lastId || Math.floor(RDate.now() / 1000)));
      SYNC.es.onmessage = function (ev) { var n; try { n = JSON.parse(ev.data); } catch (e) { return; }
        SYNC.busy = SYNC.busy.then(function () { return msgOf(n); }).then(function (m) { if (applyMsg(n, m, true)) setTimeout(function () { if (window.F2C_remoteChange) window.F2C_remoteChange(); }, 50); }); };
    } catch (e) {}
  }
  function signInAs(email) { SYNC.ready.then(function () { signInNow(email); }); }
  function signInNow(email) {
    call('requestCode', [email]);
    var m = MAIL[MAIL.length - 1], code = (String(m && m.subject).match(/\d{6}/) || [])[0];
    var tok = call('verifyCode', [email, code]).token;
    localStorage.setItem('f2ct-token', tok); localStorage.setItem('f2ct-email', email); location.reload();
  }

  window.fetch = function (url, opt) {
    if (String(url) !== PAPI) return realFetch(url, opt);
    return SYNC.ready.then(function () { return new Promise(function (res) { setTimeout(function () {
      var t = exec((opt && opt.body) || '{}');
      res(new Response(t, { headers: { 'Content-Type': 'application/json' } }));
    }, 60); }); });
  };
  /* Reset test wipes the test data on every coach's phone. */
  window.F2C_PRACTICE = { reset: function () {
    var go = function (ep) { wipe(ep || ('local' + RDate.now())); RAW.del.call(localStorage, 'p:f2ct-token'); location.reload(); };
    realFetch('https://ntfy.sh/' + SYNC.topic, { method: 'POST', body: JSON.stringify({ k: 'reset' }) }).then(function (r) { return r.json(); }).then(function (n) { go(n && n.id); }).catch(function () { go(); });
  } };

  document.addEventListener('DOMContentLoaded', function () {
    var s = document.createElement('style');
    s.textContent = '#pbar{position:fixed;left:0;right:0;bottom:0;z-index:60;height:24px;box-sizing:content-box;white-space:nowrap;background:#f97316;color:#111;font:600 12px system-ui,sans-serif;display:flex;justify-content:space-between;align-items:center;padding:0 10px env(safe-area-inset-bottom)}' +
      '#pbar button{background:#111;color:#fff;border:0;border-radius:5px;padding:2px 8px;font:600 11px system-ui}body{padding-bottom:24px}nav{bottom:calc(24px + env(safe-area-inset-bottom))!important;padding-bottom:0!important}' +
      '#pwho{position:fixed;inset:0;z-index:70;background:#0b1f4d;color:#fff;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:14px;font-family:system-ui,sans-serif;padding:24px;text-align:center}' +
      '#pwho button{width:240px;padding:16px;font:700 18px system-ui;border-radius:12px;border:0;background:#f97316;color:#111}';
    document.head.appendChild(s);
    var b = document.createElement('div'); b.id = 'pbar';
    b.innerHTML = '<span>TEST MODE <span id="psync">· connecting…</span></span><span><button id="preset">Reset test</button> <button id="pback">Real app</button></span>';
    document.body.appendChild(b);
    b.querySelector('#pback').onclick = function () { location.href = location.origin + location.pathname.replace(/practice\/.*$/, ''); };
    var n = 0; b.querySelector('#preset').onclick = function () { if (++n === 2) F2C_PRACTICE.reset(); else { this.textContent = 'Tap again to wipe'; var me = this; setTimeout(function () { n = 0; me.textContent = 'Reset test'; }, 3000); } };
    if (!localStorage.getItem('f2ct-token')) {
      var w = document.createElement('div'); w.id = 'pwho';
      w.innerHTML = '<div style="font-size:22px;font-weight:800">Test mode</div><div style="opacity:.85;max-width:320px">Ten made-up kids and today\'s workout. Try anything: times, heats, games, warmups, linking two phones. Nothing reaches the real team. Reset test wipes it and starts fresh.</div>' +
        '<button data-e="nruffin@theruffingroup.com">I\'m Nicholas</button><button data-e="theruffinhome@gmail.com">I\'m Deidra</button>';
      document.body.appendChild(w);
      [].forEach.call(w.querySelectorAll('button'), function (x) { x.onclick = function () { signInAs(x.getAttribute('data-e')); }; });
    }
  });
})();
